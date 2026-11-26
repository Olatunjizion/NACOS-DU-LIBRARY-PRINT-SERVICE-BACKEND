import Elysia from "elysia";
import { S3Client } from "bun";
import env from "../config/env";

const client = new S3Client({
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    endpoint: env.AWS_ENDPOINT_URL_S3,
    region: env.AWS_REGION,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    bucket: "uploads",
})

const generateS3Key = (prefix = 'file') => {
    return `${prefix}/${crypto.randomUUID()}`
}

export const storagePlugin = new Elysia({ name: 'storage-plugin' })
.macro({
    storage: {
        resolve(){
            return { storage: { client , generateS3Key } }
        }
    }
})