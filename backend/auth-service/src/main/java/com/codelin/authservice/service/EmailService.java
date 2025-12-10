package com.codelin.authservice.service;

import lombok.RequiredArgsConstructor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    public void sendOtpEmail(String toEmail, String otp) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("Mã xác thực OTP - Quên mật khẩu Codelin");
        message.setText("Xin chào,\n\n" +
                "Mã OTP để đặt lại mật khẩu của bạn là: " + otp + "\n\n" +
                "Mã này có hiệu lực trong 5 phút. Vui lòng không chia sẻ cho ai khác.\n\n" +
                "Trân trọng,\nCodelin Team");

        mailSender.send(message);
        System.out.println("Mail sent to " + toEmail);
    }
}