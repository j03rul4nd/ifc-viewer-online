// The 3D engine behind a figure in an article. Its own file so EmbedViewer can fetch
// it when the reader gets near the model: an article must not download three.js and
// the IFC parser for a figure nobody has scrolled to.
export { createViewer } from './viewer'
export { loadIfcForEmbed } from './embed-loader'
