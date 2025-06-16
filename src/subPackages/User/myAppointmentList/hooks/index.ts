import medicalDoctor from "@/static/images/user/medicalConsultation/medicalDoctor.png"
export default function myAppointment() {
    // 预约单状态
    const static_list = [
        {
            name:'旧版本处方记录',
            color:'#FFBC47',
            backgroundColor: '#FFF9EE',
        },
        {
            name:'待支付',
            color:'#FFBC47',
            backgroundColor: '#FFF9EE',
        },
        {
            name:'待接诊',
            color:'#FFBC47',
            backgroundColor: '#FFF9EE',
        },
        {
            name:'咨询中',
            color: '#4DA4FF',
            backgroundColor: '#DBEDFF',
        },
        {
            name:'已完成',
            color: '#4BE092',
            backgroundColor:'#EEFCF5',
        },
        {
            name:'已取消',
            color: '#999999',
            backgroundColor:'#F6F6F6',
        }
    ]
    // 预约单假数据
    const myPreBook_list = [
        {
            "id": "1930177247449333762",
            "customerId": "1772828825783947265",
            "doctorId": "1891388591456829442",
            "consultationStatus": 2,
            "preBookTime": "2025-06-05 16:17:42",
            "departmentName": "bbb",
            "institutionName": "哈哈",
            "doctorName": "测试医生管理4",
            "title": 1
        },
        {
            "id": "1929460181884981249",
            "customerId": "1772828825783947265",
            "doctorId": "1928790892534198273",
            "consultationStatus": 2,
            "preBookTime": "2025-06-02 20:00:00",
            "departmentName": "这个呢",
            "institutionName": "你好",
            "doctorImg": "http://192.168.0.220:9000/store/image/20240717/bf8bfde2ab2437b826dc27c4f575627d.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250609%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250609T031138Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=684b0464b0cf4f38111207e2021cc5cf6628bcb40a65eb819304b72b030a9b80",
            "doctorName": "壳-慈玄",
            "title": 3
        },
        {
            "id": "1929464575015649281",
            "customerId": "1772828825783947265",
            "doctorId": "1928790892534198273",
            "consultationStatus": 2,
            "preBookTime": "2025-06-02 15:00:00",
            "departmentName": "这个呢",
            "institutionName": "你好",
            "doctorImg": "http://192.168.0.220:9000/store/image/20240717/bf8bfde2ab2437b826dc27c4f575627d.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250609%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250609T031138Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=684b0464b0cf4f38111207e2021cc5cf6628bcb40a65eb819304b72b030a9b80",
            "doctorName": "壳-慈玄",
            "title": 3
        },
        {
            "id": "1929377169595887617",
            "customerId": "1772828825783947265",
            "doctorId": "1928790892534198273",
            "consultationStatus": 5,
            "preBookTime": "2025-06-02 20:00:00",
            "departmentName": "这个呢",
            "institutionName": "你好",
            "doctorImg": "http://192.168.0.220:9000/store/image/20240717/bf8bfde2ab2437b826dc27c4f575627d.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250609%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250609T031138Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=684b0464b0cf4f38111207e2021cc5cf6628bcb40a65eb819304b72b030a9b80",
            "doctorName": "壳-慈玄",
            "title": 3
        }
    ]
    // 计算时间差
    function isTimeDifferenceLessThanTenMinutes(targetTime:string) {
        targetTime = targetTime.replaceAll('-', '/')
        // 获取当前时间
        const currentTime = new Date().getTime();
        // 解析目标时间
        const targetDate = new Date(targetTime).getTime();
        // 计算时间差（以毫秒为单位）
        const timeDifference = Math.abs(targetDate - currentTime);
        // 将 10 分钟转换为毫秒
        const tenMinutesInMilliseconds = 10 * 60 * 1000;
        // 检查时间差是否小于 10 分钟
        return timeDifference < tenMinutesInMilliseconds;
    }
    return {
        static_list,
        myPreBook_list,
        isTimeDifferenceLessThanTenMinutes
    }
}