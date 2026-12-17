// Packing the Mac app signs it, and the signer looks into every file of the app at the same time. With more
// files in the app than macOS lets one process hold open (10,240), it stops with "EMFILE: too many open files".
// This app holds about 10,000 of the game's files, as near that as the other games' apps that met it.
// graceful-fs makes an open that finds no room wait its turn. build:mac loads this before electron-builder.
require('graceful-fs').gracefulify(require('fs'));
