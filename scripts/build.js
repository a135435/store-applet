require("module-alias/register");

const { spawn } = require("child_process");
const { cleanupByDirectory, coverFileContentByPath } = require("./fileUtils.js");

const PREBUILD_DIRECTORY = "./scripts/preBuild";
const MP_PROJECT_DIRECTORY = "./src";

function execPromise(command) {
  return new Promise((resolve, reject) => {
    const cmdList = command.split(" ");
    console.log("-----------------exec command-----------------");
    console.log(`${command}`);
    console.log("----------------------------------------------");

    const child = spawn(cmdList[0], cmdList.slice(1), { shell: true });
    child.stdout.on("data", (data) => {
      console.log(`${data}`);
    });
    child.stderr.on("data", (data) => {
      console.error(`${data}`);
    });
    child.on("error", (error) => {
      reject(`${command} exec error: ${error}`);
    });
    child.on("close", (code) => {
      resolve(code);
    });
  });
}

exports.build = async (isDev, cliArgs = process.argv.slice(2)) => {
  try {
    await cleanupByDirectory(PREBUILD_DIRECTORY);
    await execPromise("npx tsc --project pre_build_tsconfig.json");

    const { prodConfig } = require("./preBuild/src/config/pagesConfig.js");
    await coverFileContentByPath(
      `${MP_PROJECT_DIRECTORY}/pages.json`,
      JSON.stringify(prodConfig)
    );

    const baseCommand = isDev ? "npx uni -p mp-weixin" : "npx uni build -p mp-weixin";
    const args = Array.isArray(cliArgs) ? cliArgs.filter(Boolean) : [];
    const uniCommand = args.length ? `${baseCommand} ${args.join(" ")}` : baseCommand;

    await execPromise(uniCommand);
  } catch (e) {
    console.log(`build error: ${e}`);
  }
};
