const fs = require('fs');

function readHex(path) {
    try {
        const buf = fs.readFileSync(path);
        console.log(`Hex for ${path}:`);
        console.log(buf.toString('hex'));
        console.log(`Length: ${buf.length}`);
    } catch (e) {
        console.error(`Error reading ${path}: ${e.message}`);
    }
}

readHex('e:/MERN/chits.nasjewellers.com/server/.env');
// I can only read NAS/server/.env if I have access, let's see
readHex('e:/MERN/NAS/server/.env');
