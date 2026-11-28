import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk lee la sesión en cada pedido. No bloquea ninguna ruta: la app también se puede
// usar sin cuenta (modo demo). Las rutas que necesitan usuario lo verifican adentro.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Saltea los internos de Next.js y los archivos estáticos
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Siempre corre en las rutas de API
    "/(api|trpc)(.*)",
  ],
};
