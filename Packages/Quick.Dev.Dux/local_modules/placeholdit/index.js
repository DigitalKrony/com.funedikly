/* jshint esversion: 6 */

const fs = require('fs');
const PImage = require('pureimage');
const colors = require('./colors');
const utilities = require('../utils');

class placeholdit {
  constructor() {
    this.colors = colors;
    this.fontsReady = this.loadFonts();
  }

  buildFolder(string = utilities.required('string')) {
    let dirArray = string.split('/');
    let curDirCre = dirArray[0];

    for (var i = 0; i < dirArray.length; i++) {
      if (!fs.existsSync(curDirCre)) {
        fs.mkdirSync(curDirCre);
      }

      if (!!dirArray[i + 1]) {
        curDirCre += `/${dirArray[i + 1]}`;
      }
    }
  }

  loadFonts() {
    let weights = [
      'glyph',
      'bold',
      'light',
      'semibold',
      'semilight',
      'normal'
    ];

    return Promise.all(weights.map((weight) => {
      let newFont = PImage.registerFont(`${__dirname}/fonts/segoeui_${weight}.ttf`, 'Segoe UI', `${weight}`);
      return newFont.load();
    })).then(() => {
      console.log('Fonts loaded and ready to use.');
    });
  }

  async render(config = utilities.required('config')) {
    await this.fontsReady;
    config = Object.assign(this.defaults, config);

    if (config.string == null) {
      config.string = `${config.w} x ${config.h}`;
      config.fontSize = config.h <= 100 ? 12 : Math.round(config.h * .18);
    }

    console.log(config)

    let newPI = PImage.make(config.w, config.h);
    let ctx = newPI.getContext('2d');
    ctx.fillStyle = config.background;
    ctx.fillRect(0, 0, config.w, config.h);
    ctx.fillStyle = config.foreground;
    ctx.font = `${config.weight} ${config.fontSize}px 'Segoe UI'`;
    ctx.fillText(config.string, Math.round(config.w / 2 - config.string.split('').length * (config.fontSize / 2.1) / 2), Math.round(config.h / 2 + config.fontSize / 2));

    this.buildFolder(config.saveTo);
    const stream = fs.createWriteStream(`${config.saveTo}/${config.name}`);
    const finished = new Promise((resolve, reject) => {
      stream.once('finish', resolve);
      stream.once('error', reject);
    });

    return Promise.all([PImage.encodeJPEGToStream(newPI, stream), finished]).then(() => {
      console.log(`Image ${config.name} created.`);
    });
  }

  get defaults() {
    return {
      w: 100,
      h: 100,
      background: this.colors.whitesmoke,
      foreground: this.colors.lightslategray,
      weight: 'bold',
      fontSize: 48,
      string: null,
    };
  }
}

module.exports = new placeholdit();