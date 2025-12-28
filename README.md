# Gran Test Integrado de Control Salival (Local)

Aplicación web **100% local** (sin servidor) para uso clínico interno:
- DQ5 (Drooling Quotient 5)
- Thomas‑Stonell & Greenberg (Severidad/Frecuencia)
- Drooling Impact Scale (DIS)

## Uso rápido (GitHub Pages)
1. Sube estos archivos al repositorio (raíz).
2. En GitHub: Settings → Pages → Deploy from branch → main → /(root).
3. Abre la URL publicada.

## Uso local (offline)
- Abre `index.html` en tu navegador.
- Para mejor soporte offline (Service Worker), ejecuta un servidor local:

### Opción A (Python)
```bash
python -m http.server 8080
```
Luego abre: http://localhost:8080

### Opción B (Node)
```bash
npx serve
```

## Privacidad
- Los datos se guardan únicamente en `localStorage` del navegador del dispositivo.
- Para borrar todo: botón “Borrar datos”.

## Exportación
- Copiar informe al portapapeles
- Exportar JSON (evaluación completa)
- Exportar CSV (DIS)
- Exportar PDF: botón “Imprimir” → “Guardar como PDF”
