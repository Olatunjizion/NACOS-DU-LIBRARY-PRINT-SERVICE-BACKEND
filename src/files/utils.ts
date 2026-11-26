const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]                       
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_MAGIC = [0xff, 0xd8, 0xff]

type FileKind = 'pdf' | 'png' | 'jpeg'

const startsWith = (bytes: Uint8Array, sig: number[]) =>
    bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b)

const detectFileKind = (bytes: Uint8Array): FileKind | null => {
    if (startsWith(bytes, PDF_MAGIC)) return 'pdf'
    if (startsWith(bytes, PNG_MAGIC)) return 'png'
    if (startsWith(bytes, JPEG_MAGIC)) return 'jpeg'
    return null
}

const kindFromMime = (mime: string): FileKind | null => {
    if (mime === 'application/pdf') return 'pdf'
    if (mime === 'image/png') return 'png'
    if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpeg'
    return null
}


export {  detectFileKind , kindFromMime }