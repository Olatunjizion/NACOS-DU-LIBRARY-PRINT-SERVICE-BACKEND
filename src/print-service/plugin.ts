import Elysia, { status } from "elysia";
import db from "../db";



export const printerAvailabilityPlugin = new Elysia({ name: 'printer-availability' })
.macro({
    printerIsActive: {
        async resolve(){
            const printStatus = (await db.query.printerStatus.findFirst())?.status

            if(printStatus != 'active') return status(403 , "Printer is not active")

            return {}
        }
    }
})