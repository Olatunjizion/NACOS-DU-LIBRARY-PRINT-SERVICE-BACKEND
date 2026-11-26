import Elysia, { status } from "elysia";
import { authPlugin } from "../auth/plugin";
import { storagePlugin } from "../storage/plugin";
import { createSuccessResponse, generateCode } from "../utils";
import z from "zod";
import db from "../db";
import { files, users } from "../db/schemas";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { paystackPlugin } from "../paystack/plugin";
import env from "../config/env";
import { PDFDocument } from "pdf-lib";
import { detectFileKind, kindFromMime } from "./utils";
import { inngest } from "../inngest";
import { printerAvailabilityPlugin } from "../print-service/plugin";

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_PAGES = 300;
const MAX_PENDING_UPLOADS = 5

const PRICING_TEXTURE_MAP = {
    'colored': 200 * 100,
    'black and white': 100 * 100
}

const filesRoutes = new Elysia({
    prefix: '/files',
    tags: ['Print Service']
})
    .use(authPlugin)
    .use(storagePlugin)
    .use(paystackPlugin)
    .use(printerAvailabilityPlugin)
    .get(
        "/",
        async ({ query: { pageIndex, pageSize, search } }) => {
            // escape LIKE wildcards so "50%" or "_" in the input are treated literally
            const term = search?.replace(/[\\%_]/g, "\\$&");
            const fullName = sql`concat_ws(' ', ${users.firstName}, ${users.lastName})`;

            const where = term
                ? or(
                    ilike(files.pickupCode, `${term}%`),
                    ilike(fullName, `%${term}%`),
                    ilike(users.username, `%${term}%`),
                )
                : undefined;

            const [[{ rowCount }], rows] = await Promise.all([
                db
                    .select({ rowCount: count() })
                    .from(files)
                    .innerJoin(users, eq(files.uploadedBy, users.id))
                    .where(where),
                db
                    .select({
                        file: files,
                        user: {
                            id: users.id,
                            telegramId: users.telegramId,
                            firstName: users.firstName,
                            lastName: users.lastName,
                            username: users.username,
                            email: users.email,
                        },
                    })
                    .from(files)
                    .innerJoin(users, eq(files.uploadedBy, users.id))
                    .where(where)
                    .orderBy(sql`${files.uploadedAt} desc nulls last`, desc(files.id))
                    .limit(pageSize)
                    .offset(pageIndex * pageSize),
            ]);

            return createSuccessResponse(
                {
                    rows: rows.map((r) => ({ ...r.file, user: r.user })),
                    rowCount,
                    pageCount: Math.ceil(rowCount / pageSize),
                },
                "Files Retrieved Successfully",
            );
        },
        {
            auth: ["library staff", "admin"],
            query: z.object({
                pageIndex: z.coerce.number().int().min(0).default(0),
                pageSize: z.coerce.number().int().min(1).max(100).default(20),
                search: z.string().trim().max(100).optional(),
            }),
        },
    )
    .get(
        '/mine',
        async ({ user }) => {
            const files = await db.query.files.findMany({
                where: {
                    uploadedBy: user.id
                },
                orderBy: {
                    uploadedAt: 'desc'
                }
            })

            return createSuccessResponse(
                files,
                "Files Retrieved Successfully"
            )
        },
        {
            auth: true
        }
    )
    .get(
        '/mine/:fileId',
        async ({ user , params }) => {
            const file = await db.query.files.findFirst({
                where: {
                    uploadedBy: user.id,
                    id: params.fileId,
                },
                orderBy: {
                    uploadedAt: 'desc'
                }
            })

            if(!file) return status(404 , "File Not found")

            return createSuccessResponse(
                file,
                "File Retrieved Successfully"
            )
        },
        {
            auth: true,
            params: z.object({
                fileId: z.uuid()
            })
        }
    )
    .post(
        '/get-upload-url',
        async ({ body, user, storage: { client, generateS3Key } }) => {
            const pending = await db.$count(
                files,
                and(eq(files.uploadedBy, user.id), eq(files.status, 'pending upload'))
            )
            if (pending >= MAX_PENDING_UPLOADS) {
                return status(429, "You have too many unfinished uploads. Finish or wait for them to expire.")
            }

            const key = generateS3Key(user.id)

            const presignedUploadUrl = client.presign(key, {
                method: 'PUT',
                expiresIn: 15 * 60,
                type: body.fileType,
            })

            const [fileRecord] = await db.insert(files).values({
                fileName: body.fileName,
                fileSize: body.fileSize,
                fileType: body.fileType,
                key,
                pickupCode: generateCode(6),
                uploadedBy: user.id,
            }).returning()

            if (!fileRecord) return status(400, "Couldn't create file record")

            return createSuccessResponse(
                { presignedUploadUrl, key, fileId: fileRecord.id },
                "Upload URL generated successfully"
            )
        },
        {
            auth: true,
            storage: true,
            printerIsActive: true,
            body: z.object({
                fileName: z.string().trim().min(1).max(200)
                    .refine(
                        (n) => ['.jpg', '.jpeg', '.png', '.pdf'].some(s => n.toLowerCase().endsWith(s)),
                        "Only PDF and Image files are supported"
                    )
                    .refine((n) => !/[\/\\\u0000-\u001f]/.test(n), "Invalid file name"),
                fileSize: z.number().int().positive()
                    .max(MAX_BYTES, "File too large (max 25 MB)"),
                fileType: z.enum(['application/pdf', 'image/png', 'image/jpg', 'image/jpeg'], "Only PDF and Image files are supported"),
            }),
        }
    )
    .get(
        "get-download-url/:fileId",
        async ({ params, status, storage: { client } }) => {
            const file = await db.query.files.findFirst({
                where: { id: params.fileId },
            });
            if (!file) return status(404, "File not found");

            const url = client.presign(file.key, { method: "GET", expiresIn: 3600 });

            return createSuccessResponse({ url }, "URL generated");
        },
        { auth: ["library staff", "admin"], storage: true , printerIsActive: true, params: z.object({ fileId: z.uuid() }) },
    )
    .post(
        '/confirm-upload/:id',
        async ({ params: { id }, user, storage: { client }, body }) => {
            const file = await db.query.files.findFirst({
                where: { id, uploadedBy: user.id, status: 'pending upload' },
            })
            if (!file) return status(404, "This file either doesn't exist, is not owned by you or has already been confirmed.")

            if (!(await client.exists(file.key))) {
                return status(400, "File has not been uploaded yet.")
            }

            const { size } = await client.stat(file.key)
            if (size > MAX_BYTES) {
                await client.delete(file.key)
                return status(413, "File too large")
            }

            const bytes = new Uint8Array(await client.file(file.key).arrayBuffer())

            const detected = detectFileKind(bytes)
            if (!detected) {
                await client.delete(file.key)
                return status(400, "Only PDF, PNG and JPG files are supported")
            }

            if (detected !== kindFromMime(file.fileType)) {
                await client.delete(file.key)
                return status(400, "File content doesn't match its declared type")
            }

            let pages: number

            if (detected === 'pdf') {
                try {
                    pages = (await PDFDocument.load(bytes)).getPageCount()
                } catch {
                    return status(400, "Couldn't read this PDF (it may be corrupt or password-protected)")
                }
            } else {
                pages = 1
            }

            if (pages < 1 || pages > MAX_PAGES) return status(400, "Unsupported page count")

            const sha256 = new Bun.CryptoHasher('sha256').update(bytes).digest('hex')

            const [updated] = await db.update(files).set({
                status: 'awaiting payment',
                uploadedAt: new Date(),
                fileSize: size,
                pages,
                texture: body.texture,
                amount: pages * PRICING_TEXTURE_MAP[body.texture],
                sha256,
            }).where(and(
                eq(files.id, id),
                eq(files.uploadedBy, user.id),
                eq(files.status, 'pending upload'),
            )).returning()

            if (!updated) return status(409, "File was already confirmed")

            return createSuccessResponse(updated, "File Upload Confirmed")
        },
        {
            auth: true,
            storage: true,
            printerIsActive: true,
            params: z.object({ id: z.uuid() }),
            body: z.object({
                texture: z.enum(['black and white', 'colored']),
            })
        }
    )
    .get(
        '/payment-link/:fileId',
        async ({ user, paystack, params: { fileId }, body }) => {

            const file = await db.query.files.findFirst({
                where: {
                    id: fileId,
                    status: 'awaiting payment'
                },
                columns: { id: true, amount: true }
            })

            if (!file || !file.amount) return status(404, "File not found")

            const paymentResponse = await paystack.transaction.initialize({
                amount: file.amount,
                email: user.email ?? env.LIBRARY_EMAIL ?? '',
                currency: 'NGN',
                callback_url: `${env.FRONTEND_URL}/dashboard/payment/${fileId}`,
                metadata: JSON.stringify({ fileId, business: "NACOS DU LPS" })
            })

            if (!paymentResponse.status || !paymentResponse.data) return status(400, paymentResponse?.message ?? "Couldn't generate payment link")

            return createSuccessResponse(
                paymentResponse.data as { authorization_url: string },
                "Payment link generated successfully"
            )
        },
        {
            auth: true,
            paystack: true,
            printerIsActive: true,
            params: z.object({ fileId: z.uuid() }),
        }
    )
    .patch(
        '/mark-as-printed/:fileId',
        async ({ storage: { client }, user, params: { fileId }, body, status }) => {

            const [updatedFile] = await db.update(files).set({
                status: 'printed',
                printedAt: new Date()
            }).where(
                and(
                    eq(files.id, fileId),
                    eq(files.status, 'in queue')
                )
            ).returning()

            if (!updatedFile) return status(404, "File not found")

            if (body?.deleteAfterConfirmation && await client.exists(updatedFile.key)) {
                await client.delete(updatedFile.key)

                await db.delete(files).where(eq(files.id, fileId))
            }

            const owner = await db.query.users.findFirst({
                where: {
                    id: updatedFile.uploadedBy
                }
            })

            if(owner?.telegramId) {
                await inngest.send({
                    name: 'notifications/printing-complete',
                    data: {...updatedFile , user: owner}
                }).catch(console.log)
            }

            return createSuccessResponse(
                updatedFile,
                "File marked successfully"
            )
        },
        {
            auth: ['library staff'],
            storage: true,
            params: z.object({ fileId: z.uuid() }),
            body: z.object({
                deleteAfterConfirmation: z.boolean().optional()
            }).optional()
        }
    )
    .delete(
        '/mine/:fileId',
        async ({ user, storage: { client }, params: { fileId } }) => {

            const file = await db.query.files.findFirst({
                where: { id: fileId, uploadedBy: user.id }
            })

            if (!file) return status(404, "File not found")

            if (await client.exists(file.key)) await client.delete(file.key)

            const [deleted] = await db.delete(files).where(eq(files.id, fileId)).returning()

            if (!deleted) return status(400, "Couldn't delete file")

            return createSuccessResponse(
                deleted,
                "File Deleted Successfully"
            )
        },
        {
            auth: true,
            storage: true,
            params: z.object({
                fileId: z.uuid()
            })
        }
    )
    .delete(
        '/:fileId',
        async ({ user, storage: { client }, params: { fileId } }) => {

            const file = await db.query.files.findFirst({
                where: { id: fileId }
            })

            if (!file) return status(404, "File not found")

            if (await client.exists(file.key)) await client.delete(file.key)

            const [deleted] = await db.delete(files).where(eq(files.id, fileId)).returning()

            if (!deleted) return status(400, "Couldn't delete file")

            return createSuccessResponse(
                deleted,
                "File Deleted Successfully"
            )
        },
        {
            auth: ['library staff'],
            storage: true,
            params: z.object({
                fileId: z.uuid()
            })
        }
    )


export default filesRoutes