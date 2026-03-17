console.log("stdout test");
console.error("stderr test");
const fs = require('fs');
fs.writeFileSync('test_output.txt', 'file write test');
