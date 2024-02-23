import {JRequest} from "../index.js"
import {GlobalVar} from "../../Global.js"

const BASE_URL = GlobalVar.BASE_URL

//签名发送
const DemoApi ={
	"demo":"/demo"
}

export async function demoRequest(){
	JRequest.setCookie("")
	return new Promise((resolve,reject)=>{
		JRequest.get({
			url:`${DemoApi.demo}`,
		}).then(res=>{	
			resolve(res.data)
		}).catch(err=>{
			reject("err",err)
		})
	})
}