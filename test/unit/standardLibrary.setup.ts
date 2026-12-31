/**
 * Every unit test runs with the standard library the server ships, as the server does: its model,
 * by which names resolve into the library (`StandardLibrary`), and its documents, for go to definition
 * and hover. A test of a server without a library sets it aside itself (`setStandardLibrary`).
 */
import { resolve } from 'node:path';
import { loadStandardLibrary } from '../../server/src/library/standardLibrary.js';
import { initStandardLibraryFiles } from '../../server/src/library/standardLibraryFiles.js';

// The directory of the bundled server module, from which the server finds the library (`../../sysml.library`).
const serverDir = resolve(__dirname, '..', '..', 'dist', 'server');
const { error } = loadStandardLibrary(serverDir);
if (error) throw new Error(`The standard library model does not load: ${error}`);
initStandardLibraryFiles(serverDir);
