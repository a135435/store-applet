import {Request} from "@/utils/http/request/index"
import { getURLPrefix } from "@/utils/urlUtils"

export const JRequest = new Request({
	timeout:60000,
	baseUrl:getURLPrefix(),
})
