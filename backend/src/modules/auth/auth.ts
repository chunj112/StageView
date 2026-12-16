import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { z } from "zod";
import type { Database } from "../../database/sql.js";
import { HttpError } from "../../middleware/errors.js";

export const demoEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .endsWith(".test");
export const person = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: demoEmail,
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+?84|0)[0-9]{8,10}$/),
  })
  .strict();
const password = z
  .string()
  .min(10)
  .refine((text) => Buffer.byteLength(text) <= 72);
export const registerInput = person.extend({ password }).strict();
export const loginInput = z.object({ email: demoEmail, password }).strict();

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "CUSTOMER" | "ADMIN" | "CHECKIN_STAFF";
};
type Account = User & { passwordHash: string };
const cookie = "stageview_session";
const TTL = 12 * 60 * 60 * 1000;
const names =
  "UserId AS id,FullName AS name,Email AS email,Phone AS phone,Role AS role";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const dummyHash = bcrypt.hashSync("invalid-user-dummy-local-only", 12);

function token(request: Request) {
  const value = request.headers.cookie
    ?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export class AuthService {
  constructor(
    private readonly db: Database,
    private readonly secure: boolean,
  ) {}
  async me(request: Request) {
    const value = token(request);
    if (!value) return null;
    const [user] = await this.db.rows<User>(
      "SELECT " +
        names.replace("UserId AS", "U.UserId AS") +
        " FROM dbo.Sessions S JOIN dbo.Users U ON U.UserId=S.UserId WHERE S.TokenHash=@token AND U.Status='ACTIVE' AND S.ExpiresAt>SYSUTCDATETIME();",
      { token: hash(value) },
    );
    return user ?? null;
  }
  async require(request: Request, admin = false) {
    const user = await this.me(request);
    if (!user) throw new HttpError(401, "AUTH_REQUIRED");
    if (admin && user.role !== "ADMIN") throw new HttpError(403, "FORBIDDEN");
    return user;
  }
  async register(input: z.infer<typeof registerInput>) {
    if (await this.account(input.email))
      throw new HttpError(409, "EMAIL_EXISTS");
    const { name, email, phone } = input;
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const [user] = await this.db.rows<User>(
        `INSERT dbo.Users(FullName,Email,Phone,PasswordHash)
        OUTPUT inserted.UserId AS id,inserted.FullName AS name,inserted.Email AS email,inserted.Phone AS phone,inserted.Role AS role
        VALUES (@name,@email,@phone,@passwordHash);`,
        { name, email, phone, passwordHash },
      );
      return user;
    } catch (error) {
      if (
        [2601, 2627].includes(Number((error as { number?: number }).number)) ||
        /duplicate key/i.test(String((error as Error).message))
      )
        throw new HttpError(409, "EMAIL_EXISTS");
      throw error;
    }
  }
  private async account(email: string) {
    const [account] = await this.db.rows<Account>(
      `SELECT ${names},PasswordHash AS passwordHash FROM dbo.Users WHERE Email=@email AND Status='ACTIVE';`,
      { email },
    );
    return account ?? null;
  }
  async login(input: z.infer<typeof loginInput>) {
    const account = await this.account(input.email);
    const valid = await bcrypt.compare(
      input.password,
      account?.passwordHash ?? dummyHash,
    );
    if (!account || !valid) throw new HttpError(401, "BAD_CREDENTIALS");
    const { id, name, email, phone, role } = account;
    return { id, name, email, phone, role };
  }
  async session(response: Response, user: User, request: Request) {
    const raw = randomBytes(32).toString("hex");
    const old = token(request);
    await this.db.rows(
      `IF @old IS NOT NULL DELETE FROM dbo.Sessions WHERE TokenHash=@old;
      INSERT dbo.Sessions(TokenHash,UserId,ExpiresAt) VALUES (@token,@id,DATEADD(hour,12,SYSUTCDATETIME()));`,
      { token: hash(raw), id: user.id, old: old ? hash(old) : null },
    );
    response.cookie(cookie, raw, {
      httpOnly: true,
      sameSite: "lax",
      secure: this.secure,
      path: "/",
      maxAge: TTL,
    });
  }
  async logout(request: Request, response: Response) {
    const raw = token(request);
    if (raw)
      await this.db.rows("DELETE FROM dbo.Sessions WHERE TokenHash=@token;", {
        token: hash(raw),
      });
    response.clearCookie(cookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: this.secure,
      path: "/",
    });
  }
  async update(user: User, input: z.infer<typeof person>) {
    const { name, phone } = input;
    await this.db.rows(
      "UPDATE dbo.Users SET FullName=@name,Phone=@phone WHERE UserId=@id AND Status='ACTIVE';",
      { name, phone, id: user.id },
    );
    return { ...user, name, phone };
  }
  async bootstrap(email: string, secret: string) {
    // Existing accounts are never promoted or assigned a new password automatically.
    const normalized = demoEmail.parse(email);
    const digest = await bcrypt.hash(password.parse(secret), 12);
    await this.db.rows(
      `INSERT dbo.Users(FullName,Email,Phone,PasswordHash,Role)
      SELECT N'Quản trị StageView test',@email,'',@digest,'ADMIN'
      WHERE NOT EXISTS (SELECT 1 FROM dbo.Users WITH (UPDLOCK,HOLDLOCK) WHERE Email=@email);`,
      { email: normalized, digest },
    );
  }
}
