'use strict';

const express = require('express');
const fs = require('fs');
const url = require('url');
const placeholdit = require('../../../local_modules/placeholdit');
const router = express.Router();

const defaults = {
    saveTo: '.tmp/img',
    w: 100,
    h: 100
};

const cleanString = (string) => {
    let cleaned = string.toLowerCase();
    cleaned = cleaned.replace(new RegExp(/[`~!@#$%^&*()_|+\-=?;:'",.<>\{\}\[\]\\\/]/gi), '');
    cleaned = cleaned.replace(new RegExp(/\s/gi), '_');
    return cleaned;
};

const colors = placeholdit.colors;
const pendingImages = new Map();

const checkForColorString = (value) => {
    for (var color in colors) {
        if (color == value.toLowerCase()) {
            return colors[color];
        }
    }

    return false;
};

router.get('/img', (req, res, next) => {
    res.header('Content-Type','image/jpeg');

    let query = url.parse(req.url, true).query;
    let config = Object.assign({}, defaults, query);

    config.w = Number(config.w);
    config.h = Number(config.h);
    if (!Number.isSafeInteger(config.w) || config.w <= 0 || !Number.isSafeInteger(config.h) || config.h <= 0) {
        const error = new Error('Image width and height must be positive integers');
        error.status = 400;
        return next(error);
    }

    if (!!config.background) {
        let backgroundValue = checkForColorString(config.background);

        config.background = backgroundValue || (config.background[0] === '#' ? config.background : `#${config.background}`);
    }

    if (!!config.foreground) {
        let foregroundValue = checkForColorString(config.foreground);

        config.foreground = foregroundValue || (config.foreground[0] === '#' ? config.foreground : `#${config.foreground}`);
    }

    config.name = `${config.w}x${config.h}`;
    if (!!query.background) { config.name += `-${config.background}`}
    if (!!query.foreground) { config.name += `-${config.foreground}`}
    if (!!query.weight) { config.name += `-${config.weight}`}

    if (!!config.string) {
        config.name += `-${cleanString(config.string)}`;
    }

    config.name += '-colors-v1.jpeg';

    let filePathAndName = `${process.cwd()}/${config.saveTo}/${config.name}`;

    if (!pendingImages.has(filePathAndName) && fs.existsSync(filePathAndName)) {
        res.sendFile(filePathAndName);
    } else {
        if (!pendingImages.has(filePathAndName)) {
            const rendering = placeholdit.render(config);
            pendingImages.set(filePathAndName, rendering);
            rendering.then(
                () => pendingImages.delete(filePathAndName),
                () => pendingImages.delete(filePathAndName)
            );
        }

        pendingImages.get(filePathAndName).then(() => {
            res.sendFile(filePathAndName);
        }, next);
    }
});

module.exports = router;