import { SendByte } from '@sendbyte/node';
import env from '../env';
import { User } from '../../db/schemas';
import { verificationEmail } from './verification';

const sendbyte = new SendByte(env.SENDBYTE_API_KEY);


export const sendVerificatiomEmail = async (user: Pick<User , 'email' | 'firstName'> , verifyUrl: string) => {

    const { text , subject } = verificationEmail({
        firstName: user.firstName,
        verifyUrl
    })

    return await sendbyte.emails.send({
        from: 'NACOS DU LPS <onboarding@nacosdominionuniversity.site>',
        to: user.email,
        subject,
        text,
    });
}