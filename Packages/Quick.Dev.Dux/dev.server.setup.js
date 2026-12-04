'use strict';

const fs = require('node:fs');
const path = require('node:path');
const utils = require('./local_modules/utils');
const glob = require('globule');
const repositoryRoot = path.resolve(__dirname, '../..');

let copyList = [
  {
    "src": path.join(repositoryRoot, 'node_modules/jquery/dist/jquery.min.js'),
    "dest": "./.tmp/scripts/"
  }, {
    "src": path.join(repositoryRoot, 'node_modules/bootstrap/dist/js/bootstrap.min.js'),
    "dest": "./.tmp/scripts/"
  }, {
    "src": path.join(repositoryRoot, 'node_modules/font-awesome/fonts/*.*'),
    "dest": "./.tmp/fonts/"
  }, {
    "src": path.join(repositoryRoot, 'node_modules/@popperjs/core/dist/umd/popper.min.js'),
    "dest": "./.tmp/scripts/"
  }
];



for (let file of copyList) {
  let fileListing = glob.find(file.src);

  for (let oldFile of fileListing) {
    let fileName = path.basename(oldFile);

    utils.copy(oldFile,
      path.normalize(`${file.dest}/${fileName}`),
      () => {
        console.log(`${fileName} Copy complete.`);
      }
    );
  }
}