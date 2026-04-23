export function handleRequestFail(err: any): any {
  if (err && typeof err === "object") {
    const msg = err.errMsg || err.message || "";
    if (
      msg.includes("timeout") ||
      msg.includes("time out") ||
      msg.includes("ERR_CONNECTION_TIMED_OUT") ||
      msg.includes("ECONNABORTED") ||
      err.errno === 600001
    ) {
      err.errMsg = "当前网络不稳定，请稍后再试";
      err.message = "当前网络不稳定，请稍后再试";
    }
  }
  return err;
}
