// #722: the step list on a PC by keyboard
const { check } = require("../lib.js");
  const fs = require("fs"), src = f => fs.readFileSync(__dirname + "/../../../" + f, "utf8");
  check("#722 the step list on a PC takes the keyboard", /<nav class="op-rail" tabindex="0"/.test(src("obpc.js")));
