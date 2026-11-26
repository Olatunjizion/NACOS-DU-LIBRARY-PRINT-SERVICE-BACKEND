import db from "."
import { printerStatus, users } from "./schemas"



const seedPrinterStatus = async () => {

    const exists = await db.query.printerStatus.findFirst()

    if(!exists) {
        const [record] = await db.insert(printerStatus).values({
            status: "active"
        }).returning()

        console.log("Seeded")
        
        return { exists: !!exists , record}
    }
    
    console.log("Seeded")

    return { exists: !!exists , record: exists}
}

const clearUsers = async () => {

    const updated = await db.delete(users).returning()

    return updated
}

seedPrinterStatus().then(console.log).catch(console.log)
clearUsers().then(console.log).catch(console.log)