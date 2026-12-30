export const runtimeFolder = "bower";
export const mediaFolder = "media";

export const emptyComposition = ({ width, height }: { width: number; height: number }): string =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <title>bower</title>
    <link rel="stylesheet" href="${runtimeFolder}/bower.css" />
    <script src="${runtimeFolder}/gsap.min.js"></script>
    <script src="${runtimeFolder}/music.js"></script>
    <script src="${runtimeFolder}/bower.js"></script>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-no-timeline data-start="0" data-duration="1" data-width="${width}" data-height="${height}" style="width: ${width}px; height: ${height}px"></div>
  </body>
</html>
`;
