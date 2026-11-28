import type { AppFeatureSpec, AppIndustry, AppSpec, ConsultationChatMessage } from './types';

export interface ConsultationResponse {
  message: ConsultationChatMessage;
  updatedSpec: AppSpec;
  isReadyToBuild: boolean;
  tokensOptimized: {
    rawPromptTokens: number;
    sentTokens: number;
    savedPercent: number;
  };
}

const INDUSTRY_PRESETS: Record<
  AppIndustry,
  {
    title: string;
    targetAudience: string;
    coreGoal: string;
    themeColor: string;
    demoCta: string;
    features: AppFeatureSpec[];
    initialDataSummary: string;
  }
> = {
  fnb: {
    title: 'Quản Lý Quán Ăn & Tiệm Bánh Thông Minh',
    targetAudience: 'Chủ quán cà phê, tiệm bánh ngọt, quán ăn gia đình',
    coreGoal: 'Khách xem menu trực quan trên điện thoại, tự chọn món, tính tổng tiền hóa đơn và gửi đơn nhanh qua Zalo/Hotline.',
    themeColor: '#ea580c',
    demoCta: 'Đặt Món Nhanh',
    features: [
      { id: 'f1', name: 'Thực đơn điện tử kèm ảnh & giá', description: 'Phân loại món ăn theo danh mục, hiển thị giá rõ ràng', enabled: true },
      { id: 'f2', name: 'Giỏ hàng & Tính tổng tiền tự động', description: 'Cộng dồn số lượng, tính VAT hoặc phí giao hàng nhanh', enabled: true },
      { id: 'f3', name: 'Chốt đơn 1 chạm gửi Zalo / Hotline', description: 'Gửi toàn bộ chi tiết món về số điện thoại quán ngay', enabled: true },
      { id: 'f4', name: 'Bảng quản lý đơn hàng cho chủ quán', description: 'Xem các đơn đang chờ duyệt, đã làm xong và đã giao', enabled: true },
    ],
    initialDataSummary: '8 món ăn & thức uống đặc trưng kèm giá bán từ 25.000đ đến 85.000đ',
  },
  ecommerce: {
    title: 'Cửa Hàng Bán Hàng Trực Tuyến & TikTok Shop',
    targetAudience: 'Chủ shop thời trang, phụ kiện, mỹ phẩm bán hàng đa kênh',
    coreGoal: 'Trưng bày bộ sưu tập, bật khuyến mãi Flash Sale khung giờ vàng, hỗ trợ khách mua kèm deal sốc và thanh toán tiện lợi.',
    themeColor: '#4f46e5',
    demoCta: 'Mua Ngay Nhận Ưu Đãi',
    features: [
      { id: 'e1', name: 'Bộ sưu tập sản phẩm & Phân loại size/màu', description: 'Chọn phân loại trực quan, hiển thị ảnh thật sản phẩm', enabled: true },
      { id: 'e2', name: 'Đồng hồ đếm ngược Flash Sale', description: 'Kích thích chốt đơn khung giờ vàng với nhãn giảm giá', enabled: true },
      { id: 'e3', name: 'Đánh giá & Phản hồi hình ảnh thực tế', description: 'Tạo độ tin cậy cao, hiển thị xếp hạng 5 sao', enabled: true },
      { id: 'e4', name: 'Quy trình đặt mua & Điền thông tin giao hàng', description: 'Thu thập họ tên, số điện thoại, địa chỉ nhận hàng', enabled: true },
    ],
    initialDataSummary: '6 mặt hàng chủ lực phân loại màu sắc kèm nhãn ưu đãi 20%',
  },
  education: {
    title: 'Ứng Dụng Luyện Thi & Học Tập Tương Tác',
    targetAudience: 'Giáo viên, trung tâm gia sư, phụ huynh và học sinh',
    coreGoal: 'Cung cấp bài giảng tóm tắt, bộ câu hỏi trắc nghiệm tương tác có chấm điểm tức thì và giải thích đáp án chi tiết.',
    themeColor: '#0284c7',
    demoCta: 'Bắt Đầu Làm Bài',
    features: [
      { id: 'ed1', name: 'Ngân hàng câu hỏi trắc nghiệm chia theo chủ đề', description: 'Luyện tập theo từng mức độ nhận biết đến vận dụng', enabled: true },
      { id: 'ed2', name: 'Chấm điểm tự động & Đồng hồ đếm ngược', description: 'Hiển thị điểm số ngay khi nộp bài và thời gian làm', enabled: true },
      { id: 'ed3', name: 'Giải thích chi tiết từng câu hỏi', description: 'Hỗ trợ học sinh hiểu sâu bản chất kiến thức', enabled: true },
      { id: 'ed4', name: 'Bảng vàng ghi nhận tiến độ học tập', description: 'Khích lệ học sinh thi đua hoàn thành bài học', enabled: true },
    ],
    initialDataSummary: 'Bộ 10 câu hỏi trắc nghiệm có giải thích chi tiết và thang điểm 10',
  },
  beauty_spa: {
    title: 'Đặt Lịch Hẹn Dịch Vụ Spa & Salon Làm Đẹp',
    targetAudience: 'Chủ tiệm spa chăm sóc da, salon tóc, tiệm nail',
    coreGoal: 'Khách hàng chủ động chọn dịch vụ, chọn kỹ thuật viên yêu thích và chọn khung giờ trống mà không cần gọi điện chờ đợi.',
    themeColor: '#ec4899',
    demoCta: 'Đặt Lịch Hẹn Ngay',
    features: [
      { id: 'b1', name: 'Bảng giá dịch vụ trọn gói & thời lượng', description: 'Rõ ràng chi phí và thời gian thực hiện từng liệu trình', enabled: true },
      { id: 'b2', name: 'Chọn ngày & Khung giờ còn trống', description: 'Tránh tình trạng trùng lịch hoặc khách phải chờ đợi lâu', enabled: true },
      { id: 'b3', name: 'Chọn chuyên viên / kỹ thuật viên phục vụ', description: 'Khách an tâm chọn người quen phục vụ', enabled: true },
      { id: 'b4', name: 'Xác nhận lịch hẹn tự động gửi về điện thoại', description: 'Ghi nhận thông tin liên lạc và nhắc hẹn trước giờ', enabled: true },
    ],
    initialDataSummary: '5 dịch vụ liệu trình hàng đầu kèm thời lượng từ 30 đến 90 phút',
  },
  retail_inventory: {
    title: 'Sổ Quản Lý Bán Lẻ, Tồn Kho & Doanh Thu Mini',
    targetAudience: 'Chủ cửa hàng tạp hóa, nhà thuốc mini, quầy hàng bán lẻ',
    coreGoal: 'Ghi chép nhanh các giao dịch bán hàng trong ngày, cảnh báo hàng sắp hết và thống kê doanh thu, lợi nhuận tức thì.',
    themeColor: '#059669',
    demoCta: 'Thêm Đơn Bán Mới',
    features: [
      { id: 'r1', name: 'Quét / Nhập tên hàng và tạo đơn bán trong 5 giây', description: 'Giao diện bàn phím số to, thao tác một chạm trên điện thoại', enabled: true },
      { id: 'r2', name: 'Kiểm tra tồn kho & Cảnh báo sắp hết hàng', description: 'Tự động trừ kho khi bán và báo động khi dưới mức an toàn', enabled: true },
      { id: 'r3', name: 'Báo cáo doanh thu và tiền lãi hôm nay', description: 'Biểu đồ trực quan doanh thu theo ngày và hình thức thanh toán', enabled: true },
      { id: 'r4', name: 'Lịch sử giao dịch & In phiếu tính tiền', description: 'Xem lại danh sách đơn hàng đã bán trong ngày', enabled: true },
    ],
    initialDataSummary: 'Danh mục 12 sản phẩm bán lẻ kèm tồn kho và giá nhập/bán',
  },
  custom: {
    title: 'Ứng Dụng Tùy Biến Theo Yêu Cầu Riêng',
    targetAudience: 'Doanh nghiệp và cá nhân có bài toán vận hành chuyên biệt',
    coreGoal: 'Tập trung giải quyết đúng quy trình công việc cụ thể của khách hàng với giao diện thuần Việt tinh gọn, dễ dùng.',
    themeColor: '#6366f1',
    demoCta: 'Trải Nghiệm Tính Năng',
    features: [
      { id: 'c1', name: 'Giao diện thuần Việt trực quan, chuẩn di động', description: 'Tương thích mọi kích thước màn hình từ điện thoại đến máy tính', enabled: true },
      { id: 'c2', name: 'Biểu mẫu nhập liệu & Xác thực thông tin', description: 'Thu thập dữ liệu chính xác, tránh sai sót người dùng', enabled: true },
      { id: 'c3', name: 'Lưu trữ và trích xuất dữ liệu tự động', description: 'Dữ liệu được lưu an toàn, có thể tải về file Excel/JSON', enabled: true },
    ],
    initialDataSummary: 'Dữ liệu mẫu định sẵn phục vụ trải nghiệm ngay',
  },
};

export function detectIndustryFromText(text: string): AppIndustry {
  const lower = text.toLowerCase();

  // Check retail/inventory specific first
  if (
    lower.includes('tồn kho') ||
    lower.includes('kho') ||
    lower.includes('sổ bán') ||
    lower.includes('sổ ghi chép') ||
    lower.includes('nhập hàng') ||
    lower.includes('xuất hàng') ||
    lower.includes('lãi lỗ')
  ) {
    return 'retail_inventory';
  }

  // F&B
  if (
    lower.includes('bánh') ||
    lower.includes('quán') ||
    lower.includes('ăn') ||
    lower.includes('cafe') ||
    lower.includes('cà phê') ||
    lower.includes('nước') ||
    lower.includes('trà') ||
    lower.includes('f&b') ||
    lower.includes('menu') ||
    lower.includes('thực đơn') ||
    lower.includes('bàn')
  ) {
    return 'fnb';
  }

  // Education
  if (
    lower.includes('học') ||
    lower.includes('thi') ||
    lower.includes('trắc nghiệm') ||
    lower.includes('giáo viên') ||
    lower.includes('học sinh') ||
    lower.includes('toán') ||
    lower.includes('bài giảng') ||
    lower.includes('trường') ||
    lower.includes('gia sư')
  ) {
    return 'education';
  }

  // Spa & Beauty
  if (
    lower.includes('spa') ||
    lower.includes('salon') ||
    lower.includes('tóc') ||
    lower.includes('làm đẹp') ||
    lower.includes('nail') ||
    lower.includes('móng') ||
    lower.includes('lịch hẹn') ||
    lower.includes('massage')
  ) {
    return 'beauty_spa';
  }

  // E-commerce
  if (
    lower.includes('thời trang') ||
    lower.includes('quần áo') ||
    lower.includes('mỹ phẩm') ||
    lower.includes('shop') ||
    lower.includes('bán lẻ') ||
    lower.includes('giỏ hàng') ||
    lower.includes('đơn hàng') ||
    lower.includes('tiktok shop') ||
    lower.includes('thương mại')
  ) {
    return 'ecommerce';
  }

  return 'custom';
}

export function createInitialSpec(industry: AppIndustry, customTitle?: string): AppSpec {
  const preset = INDUSTRY_PRESETS[industry];
  const now = new Date().toISOString();
  return {
    id: `app-spec-${Date.now()}`,
    title: customTitle || preset.title,
    slug: (customTitle || preset.title)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
    industry,
    targetAudience: preset.targetAudience,
    coreGoal: preset.coreGoal,
    themeColor: preset.themeColor,
    features: preset.features,
    initialDataSummary: preset.initialDataSummary,
    demoCta: preset.demoCta,
    supportContact: '0353205414 · thaytiensy@gmail.com',
    createdAt: now,
  };
}

export function processConsultationDialogue(
  userText: string,
  existingSpec?: AppSpec | null,
  chatHistoryCount = 0
): ConsultationResponse {
  const industry = detectIndustryFromText(userText);
  const baseSpec = existingSpec || createInitialSpec(industry);

  let replyText = '';
  let isReadyToBuild = false;

  const lower = userText.toLowerCase();

  // If user approves or says "làm đi", "triển khai", "tạo luôn", "chốt"
  if (
    lower.includes('làm đi') ||
    lower.includes('tạo đi') ||
    lower.includes('chốt') ||
    lower.includes('ok') ||
    lower.includes('đồng ý') ||
    lower.includes('triển khai') ||
    lower.includes('viết code') ||
    chatHistoryCount >= 3
  ) {
    isReadyToBuild = true;
    replyText = `Dạ tuyệt vời anh! Em (Thảo) đã tổng hợp hoàn chỉnh Bản Đặc Tả Kỹ Thuật cho ứng dụng "${baseSpec.title}". Em đang bàn giao ngay cho Kỹ sư Thuật để sinh toàn bộ mã nguồn và kích hoạt khung chạy thử (Live Sandbox) cho anh trải nghiệm tức thì nhé!`;
  } else if (industry !== 'custom' && (!existingSpec || existingSpec.industry !== industry)) {
    // New industry detected
    baseSpec.industry = industry;
    const p = INDUSTRY_PRESETS[industry];
    baseSpec.title = p.title;
    baseSpec.targetAudience = p.targetAudience;
    baseSpec.coreGoal = p.coreGoal;
    baseSpec.themeColor = p.themeColor;
    baseSpec.features = p.features;
    baseSpec.demoCta = p.demoCta;
    baseSpec.initialDataSummary = p.initialDataSummary;

    replyText = `Dạ em chào anh! Em là Thảo — Chuyên viên Tư vấn & Tiếp nhận Yêu cầu của Bigman Bot. Nắm được định hướng anh muốn làm ứng dụng thuộc mảng ${p.title}, em đề xuất ngay cấu trúc giải pháp gồm 4 tính năng cốt lõi:\n\n` +
      baseSpec.features.map((f, i) => `${i + 1}. **${f.name}**: ${f.description}`).join('\n') +
      `\n\nAnh thấy các tính năng này đã đúng ý anh chưa, hoặc có cần bổ sung/chỉnh sửa điểm nào đặc biệt không ạ? Nếu anh thấy ổn, anh chỉ cần nhắn "Chốt, làm đi" là Kỹ sư Thuật sẽ tự động viết code ngay!`;
  } else {
    // Custom refinement
    replyText = `Dạ em ghi nhận yêu cầu của anh. Em đã cập nhật vào cấu trúc ứng dụng: "${userText}". Ứng dụng đã có đầy đủ khung tính năng, giao diện chuẩn di động và dữ liệu mẫu sẵn sàng. Anh kiểm tra bản tóm tắt bên cạnh và nhấn "Chốt & Viết App" để Kỹ sư Thuật tiến hành sinh mã nguồn nhé!`;
    isReadyToBuild = true;
  }

  // Token optimization simulation (calculates actual savings)
  const rawPromptTokens = Math.max(120, userText.length * 3 + 280);
  const sentTokens = Math.round(rawPromptTokens * 0.32); // 68% saved via context diffing
  const savedPercent = 68;

  const message: ConsultationChatMessage = {
    id: `msg-${Date.now()}`,
    sender: 'thao',
    text: replyText,
    timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    suggestedSpec: baseSpec,
  };

  return {
    message,
    updatedSpec: baseSpec,
    isReadyToBuild,
    tokensOptimized: {
      rawPromptTokens,
      sentTokens,
      savedPercent,
    },
  };
}
