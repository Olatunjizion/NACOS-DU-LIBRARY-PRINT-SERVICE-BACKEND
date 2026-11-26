import { hash } from "bcrypt"

export const createSuccessResponse = <T>(data: T , message: string) => {

    return {
        success: true,
        message,
        data
    }
}

export const generatePassword = async () => {
    const characters = 'abcdefghijklmnopqrstuvwxyz1234567890'.split('')

    let password = ''
    
    for(let i = 0; i < 8; i++){
        password += characters[Math.floor(Math.random() * characters.length)]
    }

    const encryptedPassword = await hash(password , 10)

    return {
        password,
        encryptedPassword
    }
}

export const generateCode = (n = 6) => {

    let code = ''

    for (let i = 0; i < n; i++) {
        code += Math.floor(Math.random() * 9)
    }

    return code
}

export const formatCurrency = (amount: number) => Intl.NumberFormat('en-US', {
  currency: 'NGN',
  style: 'currency'
}).format(amount)

export const encodeEmail = (email: string) =>
  Buffer.from(email.trim().toLowerCase(), "utf8").toString("base64url");

export const decodeEmail = (encoded: string) =>
  Buffer.from(encoded, "base64url").toString("utf8");

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Accepts either a raw email ("me@x.com") or an encoded one ("bWVAeC5jb20")
export function parseEmail(value?: string): string | null {
  if (!value) return null;
  const candidate = value.includes("@") ? value : decodeEmail(value);
  return EMAIL_RE.test(candidate) ? candidate.toLowerCase() : null;
}
