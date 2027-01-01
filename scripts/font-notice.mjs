// Each copy of the fonts must carry its copyright notice and licence.
import fs from "node:fs";

const folder = new URL("../fonts/licenses/", import.meta.url),
  licences = fs.readdirSync(folder).map((f) => fs.readFileSync(new URL(f, folder), "utf8").trim());
export const fontNotice = `Bundled fonts
${licences.map((l) => l.split("\n")[0]).join("\n")}

${licences[0].slice(licences[0].indexOf("This Font Software"))}`;
