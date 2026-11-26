import { defineRelations } from "drizzle-orm";
import { integer, pgTable, text, timestamp, uuid, bigint, boolean } from "drizzle-orm/pg-core";


export const users = pgTable('users', {
    id: uuid().primaryKey().defaultRandom(),
    telegramId: bigint('telegram_id', { mode: 'number' }).unique(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    username: text('username'),
    password: text().notNull(),
    email: text('email').unique().notNull(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    role: text('role', { enum: ['user', 'library staff', 'admin'] }).default('user').notNull(),
    createdAt: timestamp('created_at').$defaultFn(() => new Date()),
    updatedAt: timestamp('updated_at').$defaultFn(() => new Date()).$onUpdateFn(() => new Date()),
})

export const files = pgTable('files', {
    id: uuid().defaultRandom().primaryKey(),
    fileName: text().notNull(),
    fileSize: integer().notNull(),
    fileType: text().notNull(),
    pages: integer(),
    amount: integer(),
    sha256: text(),
    pickupCode: text('pickup_code').notNull(),
    uploadedBy: uuid().references(() => users.id , { onDelete: 'cascade' }).notNull(),
    key: text().notNull(),
    texture: text('texture', { enum: ['black and white', 'colored'] }).default('black and white'),
    status: text('status', { enum: ['pending upload', 'awaiting payment', 'in queue', 'upload failed', 'printed'] }).notNull().default('pending upload'),
    createdAt: timestamp('created_at').$defaultFn(() => new Date()),
    uploadedAt: timestamp('uploaded_at'),
    paymentCompletedAt: timestamp('payment_completed_at'),
    printedAt: timestamp('printed_at'),
})

export const printerStatus = pgTable('printer_status', {
    id: uuid().defaultRandom().primaryKey(),
    status: text('status', { enum: ['active', 'inactive'] }).default('active').notNull(),
    createdAt: timestamp('created_at').$defaultFn(() => new Date()),
    updatedAt: timestamp('updated_at').$defaultFn(() => new Date()).$onUpdateFn(() => new Date()),
})

export const telegramAuthTokens = pgTable('telegram_auth_tokens', {
    id: uuid().primaryKey().defaultRandom(),
    telegramId: integer('telegram_id').unique().references(() => users.telegramId),
    token: text().notNull(),
    createdAt: timestamp('created_at').$defaultFn(() => new Date()),
})

export const relations = defineRelations({
    users,
    files,
    telegramAuthTokens,
    printerStatus
}, (r) => ({
    files: {
        user: r.one.users({
            from: r.files.uploadedBy,
            to: r.users.id
        })
    },
    users: {
        files: r.many.files()
    }
}))

export type User = typeof users.$inferSelect

export type PrintFile = typeof files.$inferSelect