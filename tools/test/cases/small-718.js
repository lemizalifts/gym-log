// #718: a true sentence in setup
const { check } = require("../lib.js");
  const fs = require("fs"), src = f => fs.readFileSync(__dirname + "/../../../" + f, "utf8");
  check("#718 setup says where to add a training type", !/Your main pick sets your plan\. You can change it later in Me/.test(src("setup.js")) && /hold Train in the bottom bar/.test(src("setup.js")));
