# My Glyph app

A starting point for an app for Even Realities G2 glasses, built with
[Glyph](https://github.com/gabrielevierti/glyph).

```bash
npm install
npm run dev
```

Open the address Vite prints. You get the app and, under it, what the glasses
would show — with every update taking as long as the Bluetooth link takes.
Enter is a tap, Backspace a double tap, the arrow keys a scroll.

The app is [`src/main.ts`](src/main.ts): one screen. Change what it says,
then look at the examples in the Glyph repository — clock, counter, menu,
reader, gauge — each of which is one file you can drop into `src/`.

## On the glasses

```bash
npm run sim        # Even's simulator (start `npm run dev` first)
npm run qr         # a QR code to scan in the Even app: phone and computer on the same network
npm run pack       # build my-glyph-app.ehpk, to install or submit
```

Before you pack, give the app its own identity in [`app.json`](app.json):
`package_id`, `name`, `version`.

## Read

- [Getting started](https://github.com/gabrielevierti/glyph/blob/main/docs/GETTING-STARTED.md)
- [Text the glasses draw](https://github.com/gabrielevierti/glyph/blob/main/docs/NATIVE-TEXT.md)
- [The link](https://github.com/gabrielevierti/glyph/blob/main/docs/TRANSPORT.md)
