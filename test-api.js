import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 10, // Giả lập 10 người dùng
  duration: '10s',
};

export default function () {
  const url = 'http://host.docker.internal:8080/api/v1/auth/login';
  
  // Payload JSON gửi đi (Thay bằng tài khoản thật trong DB của bạn)
  const payload = JSON.stringify({
    email: 'admin@gmail.com',  
    password: '123456'
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // Gửi request POST Login
  const res = http.post(url, payload, params);

  // In lỗi ra terminal nếu login thất bại
  if (res.status !== 200) {
     console.log(`❌ Lỗi Login: ${res.status} - ${res.body}`);
  }

  check(res, {
    'status was 200': (r) => r.status == 200,
    'token received': (r) => r.body.includes('accessToken'), // Kiểm tra xem có nhận được token không
  });

  sleep(1);
}