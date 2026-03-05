# Calculadora Punto de Equilibrio (Web)

Aplicación web SPA para gestionar punto de equilibrio y eficiencia por turno o día en restaurante.

## Ejecutar en el ordenador (navegador)

1. Instala dependencias:

```bash
npm install
```

2. Levanta la app en modo desarrollo:

```bash
npm run dev:web
```

3. Abre en tu navegador del ordenador:

- `http://localhost:5173`

## Acceder desde otro equipo en la misma red

Con `npm run dev:web` verás también una URL de red, por ejemplo:

- `http://192.168.x.x:5173`

Usa esa URL en otro ordenador/móvil conectado al mismo Wi‑Fi.

## Versión producción (web)

```bash
npm run build
npm run preview:web
```

Abrir:

- `http://localhost:4173`

## Stack

- React + Vite + TypeScript
- Tailwind CSS
- Recharts
