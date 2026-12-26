# Lamp Lab

Panel de bolsillo para seguir nuestra participación en el [Lamp Hackathon](https://autonomous.ai/lamp-hackathon) de Autonomous: qué partidas quedan por ver, cómo vamos en la tabla y una conversación con quien programa la lámpara.

La página está en <https://jrubiosainz.github.io/lamplab/> y se abre con contraseña.

## Cómo funciona

- La web es estática: `index.html`, `lamplab.css` y `lamplab.js`, sin dependencias ni servicios de terceros.
- Los datos viven en la rama `datos`, en un único archivo cifrado con AES-GCM. El navegador lo descifra con la contraseña (PBKDF2-SHA-256); aquí no hay nada legible.
- Los mensajes salen cifrados como avisos (*issues*) de este repositorio, firmados por la cuenta que los envía. El taller los recoge, los cierra y contesta en la propia página.

Es un proyecto personal: los avisos de otras cuentas no se leen.

## Licencias

Las tipografías Anton, Barlow y Barlow Condensed se distribuyen con la SIL Open Font License; los textos están en `fonts/`.
