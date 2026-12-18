# Nini Nook

App para ferias (React 19 + Vite 8 + TypeScript + PWA), pensada para el celular y que también funciona en computador.
Pantallas: inicio (resumen, calendario, gráfico), iniciar día, seleccionar menús, ventas con método de pago y cuenta,
cierre de caja, detalle tipo boleta (imprimir / abrir en Excel), historial, menús, insumos, lista de compras,
finanzas y perfil (negocio, trabajadores, presupuesto inicial, cuentas para transferir).

## Probar
Necesitas Node 22.12 o superior.

    npm install
    npm run dev

En **Perfil → Datos y sincronización** hay "Cargar datos de ejemplo". Bórralos antes de usar datos reales.

## Funciona sin señal
Todo se guarda primero en el teléfono. Con Supabase (opcional) se sincroniza entre los dos celulares.

## Sincronizar (Supabase)
1. Crea un proyecto en supabase.com y ejecuta `supabase/schema.sql` (cambia antes los dos correos del final).
2. En Authentication crea los dos usuarios y desactiva el registro de nuevos.
3. Copia `.env.example` a `.env` con la URL y la clave pública (anon/publishable). Nunca uses `service_role`.

## Publicar e instalar
Sube a Vercel o Netlify (`npm run build`, carpeta `dist`) con las dos variables de `.env`.
Android: Chrome → Instalar app. iPhone: Safari → Compartir → Agregar a inicio.

## Notas
- El detalle del día es un control interno, no reemplaza la boleta electrónica del SII.
- "Abrir en Excel" descarga un .csv que Excel abre directamente.
- Los datos bancarios del Perfil quedan en el teléfono (y en tu Supabase privado si lo activas).
