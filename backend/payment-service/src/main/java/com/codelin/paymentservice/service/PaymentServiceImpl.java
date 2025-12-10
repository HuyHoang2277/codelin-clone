package com.codelin.paymentservice.service;

import com.codelin.paymentservice.client.CourseClient; // Import Feign Client
import com.codelin.paymentservice.config.VNPayConfig;
import com.codelin.paymentservice.dto.ChartDataResponse;
import com.codelin.paymentservice.dto.PaymentResponse;
import com.codelin.paymentservice.dto.PaymentStatsResponse;
import com.codelin.paymentservice.dto.TopCourseDto;
import com.codelin.paymentservice.dto.event.PaymentEvent;
import com.codelin.paymentservice.entity.PaymentTransaction;
import com.codelin.paymentservice.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentServiceImpl implements PaymentService {

    private final VNPayConfig vnPayConfig;
    private final PaymentRepository paymentRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    // [QUAN TRỌNG] Inject CourseClient để lấy tên khóa học mới nhất
    private final CourseClient courseClient;

    // ==========================================
    // 1. TẠO THANH TOÁN (VNPay)
    // ==========================================
    @Override
    public String createPayment(Long userId, Long courseId, String courseName, BigDecimal amount, String couponCode, HttpServletRequest request) {
        String orderTxnId = VNPayConfig.getRandomNumber(8);

        // Lưu snapshot tên khóa học vào DB
        PaymentTransaction transaction = PaymentTransaction.builder()
                .userId(userId)
                .courseId(courseId)
                .courseName(courseName)
                .amount(amount)
                .couponCode(couponCode)
                .transactionNo(orderTxnId)
                .status("PENDING")
                .build();
        paymentRepository.save(transaction);

        // Logic VNPay giữ nguyên
        String vnp_Version = "2.1.0";
        String vnp_Command = "pay";
        String vnp_TxnRef = orderTxnId;
        String vnp_IpAddr = VNPayConfig.getIpAddress(request);
        String vnp_TmnCode = vnPayConfig.vnp_TmnCode;

        long amountVal = amount.longValue() * 100;

        Map<String, String> vnp_Params = new HashMap<>();
        vnp_Params.put("vnp_Version", vnp_Version);
        vnp_Params.put("vnp_Command", vnp_Command);
        vnp_Params.put("vnp_TmnCode", vnp_TmnCode);
        vnp_Params.put("vnp_Amount", String.valueOf(amountVal));
        vnp_Params.put("vnp_CurrCode", "VND");
        vnp_Params.put("vnp_TxnRef", vnp_TxnRef);
        vnp_Params.put("vnp_OrderInfo", "Thanh toan don hang:" + vnp_TxnRef);
        vnp_Params.put("vnp_OrderType", "other");
        vnp_Params.put("vnp_Locale", "vn");
        vnp_Params.put("vnp_ReturnUrl", vnPayConfig.vnp_ReturnUrl);
        vnp_Params.put("vnp_IpAddr", vnp_IpAddr);

        Calendar cld = Calendar.getInstance(TimeZone.getTimeZone("Etc/GMT+7"));
        SimpleDateFormat formatter = new SimpleDateFormat("yyyyMMddHHmmss");
        String vnp_CreateDate = formatter.format(cld.getTime());
        vnp_Params.put("vnp_CreateDate", vnp_CreateDate);

        cld.add(Calendar.MINUTE, 15);
        String vnp_ExpireDate = formatter.format(cld.getTime());
        vnp_Params.put("vnp_ExpireDate", vnp_ExpireDate);

        List<String> fieldNames = new ArrayList<>(vnp_Params.keySet());
        Collections.sort(fieldNames);
        StringBuilder hashData = new StringBuilder();
        StringBuilder query = new StringBuilder();
        Iterator<String> itr = fieldNames.iterator();
        while (itr.hasNext()) {
            String fieldName = itr.next();
            String fieldValue = vnp_Params.get(fieldName);
            if ((fieldValue != null) && (fieldValue.length() > 0)) {
                hashData.append(fieldName);
                hashData.append('=');
                hashData.append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                query.append(URLEncoder.encode(fieldName, StandardCharsets.US_ASCII));
                query.append('=');
                query.append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                if (itr.hasNext()) {
                    query.append('&');
                    hashData.append('&');
                }
            }
        }
        String queryUrl = query.toString();
        String vnp_SecureHash = vnPayConfig.hmacSHA512(vnPayConfig.secretKey, hashData.toString());
        queryUrl += "&vnp_SecureHash=" + vnp_SecureHash;
        return vnPayConfig.vnp_PayUrl + "?" + queryUrl;
    }

    // ==========================================
    // 2. XỬ LÝ CALLBACK
    // ==========================================
    @Override
    @Transactional
    public PaymentEvent handleCallback(Map<String, String> queryParams) {
        String vnp_ResponseCode = queryParams.get("vnp_ResponseCode");
        String vnp_TxnRef = queryParams.get("vnp_TxnRef");
        String vnp_TransactionNo = queryParams.get("vnp_TransactionNo");
        String vnp_SecureHash = queryParams.get("vnp_SecureHash");

        Map<String, String> fields = new HashMap<>(queryParams);
        fields.remove("vnp_SecureHash");
        fields.remove("vnp_SecureHashType");
        List<String> fieldNames = new ArrayList<>(fields.keySet());
        Collections.sort(fieldNames);
        StringBuilder hashData = new StringBuilder();
        Iterator<String> itr = fieldNames.iterator();
        while (itr.hasNext()) {
            String fieldName = itr.next();
            String fieldValue = fields.get(fieldName);
            if ((fieldValue != null) && (fieldValue.length() > 0)) {
                hashData.append(fieldName);
                hashData.append('=');
                hashData.append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                if (itr.hasNext()) {
                    hashData.append('&');
                }
            }
        }

        String calculatedHash = vnPayConfig.hmacSHA512(vnPayConfig.secretKey, hashData.toString());
        if (!calculatedHash.equals(vnp_SecureHash)) {
            System.err.println("Checksum failed!");
        }

        PaymentTransaction transaction = paymentRepository.findByTransactionNo(vnp_TxnRef)
                .orElseThrow(() -> new RuntimeException("Giao dịch không tồn tại"));

        transaction.setBankCode(queryParams.get("vnp_BankCode"));
        transaction.setResponseCode(vnp_ResponseCode);

        if(vnp_TransactionNo != null && !vnp_TransactionNo.equals("0")) {
            transaction.setTransactionNo(vnp_TransactionNo);
        }

        PaymentEvent event = PaymentEvent.builder()
                .orderId(vnp_TxnRef)
                .userId(transaction.getUserId())
                .courseId(transaction.getCourseId())
                .amount(transaction.getAmount().doubleValue())
                .couponCode(transaction.getCouponCode())
                .build();

        if ("00".equals(vnp_ResponseCode)) {
            transaction.setStatus("SUCCESS");
            event.setStatus("SUCCESS");
            try {
                // Gửi Kafka khi thanh toán thành công
                kafkaTemplate.send("payment-success-events", event);
            } catch (Exception e) {
                System.err.println("Lỗi gửi Kafka: " + e.getMessage());
            }
        } else {
            transaction.setStatus("FAILED");
            event.setStatus("FAILED");
        }

        paymentRepository.save(transaction);
        return event;
    }

    @Override
    public List<PaymentResponse> getAllTransactions() {
        return paymentRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(tx -> PaymentResponse.builder()
                        .id(tx.getId())
                        .userId(tx.getUserId())
                        .courseId(tx.getCourseId())
                        .amount(tx.getAmount())
                        .transactionNo(tx.getTransactionNo())
                        .bankCode(tx.getBankCode())
                        .status(tx.getStatus())
                        .createdAt(tx.getCreatedAt())
                        .build())
                .collect(Collectors.toList());
    }

    // ==========================================
    // 3. THỐNG KÊ TỔNG QUAN (DASHBOARD)
    // ==========================================
    @Override
    public PaymentStatsResponse getStats(int year) {
        BigDecimal totalRevenue = paymentRepository.sumTotalRevenue();
        Long totalSold = paymentRepository.countTotalSold();

        LocalDateTime startToday = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        LocalDateTime endToday = LocalDateTime.of(LocalDate.now(), LocalTime.MAX);
        BigDecimal todayRevenue = paymentRepository.sumRevenueBetween(startToday, endToday);

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startThisMonth = now.withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0);
        LocalDateTime endThisMonth = now;

        LocalDateTime startLastMonth = startThisMonth.minusMonths(1);
        LocalDateTime endLastMonth = startLastMonth.plusMonths(1).minusSeconds(1);

        BigDecimal thisMonthRev = paymentRepository.sumRevenueBetween(startThisMonth, endThisMonth);
        BigDecimal lastMonthRev = paymentRepository.sumRevenueBetween(startLastMonth, endLastMonth);

        Long thisMonthOrd = paymentRepository.countOrdersBetween(startThisMonth, endThisMonth);
        Long lastMonthOrd = paymentRepository.countOrdersBetween(startLastMonth, endLastMonth);

        double revGrowth = 0.0;
        if (lastMonthRev != null && lastMonthRev.compareTo(BigDecimal.ZERO) > 0) {
            revGrowth = thisMonthRev.subtract(lastMonthRev)
                    .divide(lastMonthRev, 4, RoundingMode.HALF_UP)
                    .doubleValue() * 100;
        } else if (thisMonthRev != null && thisMonthRev.compareTo(BigDecimal.ZERO) > 0) {
            revGrowth = 100.0;
        }

        double ordGrowth = 0.0;
        if (lastMonthOrd != null && lastMonthOrd > 0) {
            ordGrowth = ((double)(thisMonthOrd - lastMonthOrd) / lastMonthOrd) * 100;
        } else if (thisMonthOrd != null && thisMonthOrd > 0) {
            ordGrowth = 100.0;
        }

        return PaymentStatsResponse.builder()
                .totalRevenue(totalRevenue)
                .totalCoursesSold(totalSold)
                .todayRevenue(todayRevenue)
                .thisMonthRevenue(thisMonthRev)
                .lastMonthRevenue(lastMonthRev)
                .monthlyGrowth(revGrowth)
                .thisMonthOrders(thisMonthOrd)
                .lastMonthOrders(lastMonthOrd)
                .orderGrowth(ordGrowth)
                .build();
    }

    // ==========================================
    // 4. BIỂU ĐỒ & TOP COURSE (NÂNG CẤP)
    // ==========================================
    @Override
    public ChartDataResponse getChartData(String type) {
        LocalDateTime now = LocalDateTime.now();
        List<String> labels = new ArrayList<>();
        List<BigDecimal> currentData = new ArrayList<>();
        List<BigDecimal> previousData = new ArrayList<>(); // Line so sánh

        LocalDateTime currentStart, currentEnd, prevStart, prevEnd;
        String comparisonLabel;

        if ("MONTH".equalsIgnoreCase(type)) {
            // --- NĂM NAY vs NĂM NGOÁI ---
            currentStart = LocalDateTime.of(now.getYear(), 1, 1, 0, 0);
            currentEnd = LocalDateTime.of(now.getYear(), 12, 31, 23, 59);

            prevStart = currentStart.minusYears(1);
            prevEnd = currentEnd.minusYears(1);
            comparisonLabel = "so với năm " + (now.getYear() - 1);

            // Chart tháng
            List<Object[]> results = paymentRepository.getRevenueByMonthInYear(now.getYear());
            BigDecimal[] monthlyData = new BigDecimal[12];
            Arrays.fill(monthlyData, BigDecimal.ZERO);
            for(Object[] row : results) monthlyData[(int)row[0] - 1] = (BigDecimal) row[1];

            for(int i=0; i<12; i++) {
                labels.add("Thg " + (i+1));
                currentData.add(monthlyData[i]);
                previousData.add(BigDecimal.ZERO); // Tạm để 0 vì chưa query năm ngoái
            }
        } else {
            // --- 7 NGÀY QUA vs 7 NGÀY TRƯỚC (Default) ---
            currentEnd = now.withHour(23).withMinute(59);
            currentStart = now.minusDays(6).withHour(0).withMinute(0);

            prevEnd = currentStart.minusSeconds(1);
            prevStart = prevEnd.minusDays(6).withHour(0).withMinute(0);
            comparisonLabel = "so với 7 ngày trước";

            Map<String, BigDecimal> currentMap = getDailyRevenueMap(currentStart, currentEnd);
            Map<String, BigDecimal> prevMap = getDailyRevenueMap(prevStart, prevEnd);

            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM");

            for (int i = 0; i < 7; i++) {
                LocalDateTime dCurrent = currentStart.plusDays(i);
                LocalDateTime dPrev = prevStart.plusDays(i);

                labels.add(dCurrent.format(formatter));
                currentData.add(currentMap.getOrDefault(dCurrent.toLocalDate().toString(), BigDecimal.ZERO));
                previousData.add(prevMap.getOrDefault(dPrev.toLocalDate().toString(), BigDecimal.ZERO));
            }
        }

        // Tính tổng & Tăng trưởng
        BigDecimal totalCurrent = currentData.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalPrev = previousData.stream().reduce(BigDecimal.ZERO, BigDecimal::add);

        double growth = 0.0;
        if (totalPrev.compareTo(BigDecimal.ZERO) > 0) {
            growth = totalCurrent.subtract(totalPrev)
                    .divide(totalPrev, 4, RoundingMode.HALF_UP)
                    .doubleValue() * 100;
        } else if (totalCurrent.compareTo(BigDecimal.ZERO) > 0) {
            growth = 100.0;
        }

        // --- TOP KHÓA HỌC BÁN CHẠY (Tháng này) ---
        List<TopCourseDto> topCourses = paymentRepository.findTopCourses(
                now.withDayOfMonth(1).withHour(0).withMinute(0),
                now
        );

        // [MỚI] Dùng Feign Client để cập nhật tên khóa học mới nhất
        for (TopCourseDto dto : topCourses) {
            try {
                // Gọi sang Course Service (yêu cầu CourseClient đã config)
                // Nếu dto.getCourseName() từ DB bị cũ hoặc null, ta update
                var courseInfo = courseClient.getCourseDetail(dto.getCourseId());
                if (courseInfo != null && courseInfo.getTitle() != null) {
                    dto.setCourseName(courseInfo.getTitle()); // Cập nhật tên mới nhất
                }
            } catch (Exception e) {
                log.warn("Không lấy được tên mới cho courseId {}: {}", dto.getCourseId(), e.getMessage());
                // Fallback: Giữ nguyên tên trong DB (snapshot) hoặc để ID
            }
        }

        return ChartDataResponse.builder()
                .labels(labels)
                .currentData(currentData) // Line 1
                .previousData(previousData) // Line 2 (Nét đứt)
                .totalRevenue(totalCurrent)
                .growthRate(growth)
                .comparisonLabel(comparisonLabel)
                .topCourses(topCourses) // Bảng xếp hạng
                .build();
    }

    private Map<String, BigDecimal> getDailyRevenueMap(LocalDateTime start, LocalDateTime end) {
        List<Object[]> results = paymentRepository.getRevenueDailyBetween(start, end);
        Map<String, BigDecimal> map = new HashMap<>();
        for (Object[] row : results) {
            map.put(row[0].toString(), (BigDecimal) row[1]);
        }
        return map;
    }

    @Override
    public BigDecimal getTotalRevenue() { return paymentRepository.sumTotalRevenue(); }

    @Override
    public List<BigDecimal> getMonthlyRevenue(int year) { return new ArrayList<>(); }
}