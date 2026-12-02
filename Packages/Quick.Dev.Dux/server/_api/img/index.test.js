'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');
const express = require('express');
const PImage = require('pureimage');
const router = require('./index');

test('creates missing images before sending them and serves cached images', async () => {
    const originalDirectory = process.cwd();
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dux-img-test-'));
    process.chdir(directory);

    const app = express();
    app.use(router);
    app.use((err, req, res, next) => res.status(err.status || 500).send(err.message));
    const server = await new Promise((resolve) => {
        const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });

    const get = (query) => new Promise((resolve, reject) => {
        const request = http.get(`http://127.0.0.1:${server.address().port}/img?${query}`, (res) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body: Buffer.concat(chunks) }));
            res.on('error', reject);
        });
        request.setTimeout(5000, () => request.destroy(new Error('Image request timed out')));
        request.on('error', reject);
    });

    try {
        fs.mkdirSync('.tmp/img', { recursive: true });
        fs.writeFileSync('.tmp/img/111x77.jpeg', 'stale image');
        const [first, concurrent, different] = await Promise.all([
            get('w=111&h=77'),
            get('w=111&h=77'),
            get('w=112&h=78')
        ]);
        for (const response of [first, concurrent, different]) {
            assert.equal(response.status, 200);
            assert.equal(response.type, 'image/jpeg');
        }
        assert.deepEqual(first.body, concurrent.body);
        for (const [response, width, height] of [[first, 111, 77], [different, 112, 78]]) {
            const image = await PImage.decodeJPEGFromStream(Readable.from(response.body));
            assert.equal(image.width, width);
            assert.equal(image.height, height);
            for (const value of image.data.subarray(0, 3)) {
                assert.ok(Math.abs(value - 245) <= 2, 'default background should be whitesmoke');
            }
            assert.ok(image.data.some((value, index) => index % 4 === 0 && value < 180), 'image should contain visible text');
        }
        const cached = await get('w=111&h=77');
        assert.equal(cached.status, 200);
        assert.deepEqual(cached.body, first.body);

        for (const [background, expected] of [
            ['red', [255, 0, 0]],
            ['%2300ff00', [0, 255, 0]],
            ['0000ff', [0, 0, 255]]
        ]) {
            const response = await get(`w=113&h=79&background=${background}`);
            assert.equal(response.status, 200);
            const image = await PImage.decodeJPEGFromStream(Readable.from(response.body));
            for (let i = 0; i < 3; i++) {
                assert.ok(Math.abs(image.data[i] - expected[i]) <= 3, `background ${background} should render correctly`);
            }
        }

        const coloredText = await get('w=200&h=100&foreground=%23ff0000');
        assert.equal(coloredText.status, 200);
        const textImage = await PImage.decodeJPEGFromStream(Readable.from(coloredText.body));
        let hasRedText = false;
        for (let i = 0; i < textImage.data.length; i += 4) {
            if (textImage.data[i] > 180 && textImage.data[i + 1] < 120 && textImage.data[i + 2] < 120) {
                hasRedText = true;
                break;
            }
        }
        assert.ok(hasRedText, 'foreground should render in the requested color');

        for (const query of ['w=invalid', 'h=0', 'w=1.5']) {
            const response = await get(query);
            assert.equal(response.status, 400);
        }

        fs.writeFileSync('blocked', '');
        const failed = await get('w=113&h=79&saveTo=blocked/sub');
        assert.equal(failed.status, 500);
    } finally {
        await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
        process.chdir(originalDirectory);
        fs.rmSync(directory, { recursive: true, force: true });
    }
});
