import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { expo } from "@better-auth/expo";
import prisma from "@/lib/prisma";
import { Resend } from "resend";
import ForgotPasswordEmail from "@/components/emails/reset-password";

const resend = new Resend(process.env.RESEND_API_KEY as string);

const mobileOrigins = ["kitcomart://", "kitcomart://*", "kitcomartapp://", "kitcomartapp://*"];

function isAuthRedirectRequest(request?: Request): boolean {
    if (!request) return false;
    const pathname = new URL(request.url).pathname;
    return pathname.includes("/callback")
        || pathname.endsWith("/magic-link/verify")
        || pathname.endsWith("/verify-email");
}

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql",
    }),
    trustedOrigins: (request) => [
        ...(!isAuthRedirectRequest(request) ? mobileOrigins : []),
        ...(process.env.NODE_ENV === "development"
            ? ["exp://", "exp://**", "exp://192.168.*.*:*/**"]
            : []),
    ],
    plugins: [expo()],
    emailAndPassword: {
        enabled: true,
        sendResetPassword: async ({ user, url }) => {
            try {
                const { error } = await resend.emails.send({
                    from: "onboarding@resend.dev",
                    to: user.email,
                    subject: 'Reset your password',
                    react: ForgotPasswordEmail({
                        username: user.name,
                        resetUrl: url,
                        userEmail: user.email,
                    })
                });

                if (error) {
                    console.error("Password reset email delivery failed", {
                        code: error.name,
                        statusCode: error.statusCode,
                    });
                }
            } catch (error) {
                console.error("Password reset email delivery failed", {
                    message: error instanceof Error ? error.message : "Unknown email delivery error",
                });
            }
        }

    },
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
    },
});