import type { ChannelId, ContentFrameworkId, PolicyMode, ToneId } from '../types';

export interface ContentFrameworkSpec {
  id: ContentFrameworkId;
  label: string;
  shortDesc: string;
  sections: string[];
}

export const CONTENT_FRAMEWORKS: Record<ContentFrameworkId, ContentFrameworkSpec> = {
  social_promo: {
    id: 'social_promo',
    label: 'Bán hàng & Chia sẻ MXH',
    shortDesc: 'Mở đầu bắt đúng vấn đề → Nêu lợi ích chính → Kêu gọi hành động tự nhiên.',
    sections: ['Hook 2 dòng đầu', 'Lợi ích & Số liệu gốc', 'CTA tương tác'],
  },
  pr_article: {
    id: 'pr_article',
    label: 'Bài PR / Thông cáo (5W1H)',
    shortDesc: 'Cấu trúc báo chí chuẩn mực: Sự kiện/Vấn đề → Giải pháp & Bằng chứng → Tầm nhìn & Liên hệ.',
    sections: ['Tiêu đề báo chí', 'Sapo 5W1H', 'Giá trị thực chứng', 'Thông tin thương hiệu'],
  },
  product_review: {
    id: 'product_review',
    label: 'Review SP (Ưu – Nhược – Chốt)',
    shortDesc: 'Đánh giá công tâm tăng độ tin cậy: Trải nghiệm thật → Ưu điểm → Lưu ý/Nhược điểm → Ai nên mua.',
    sections: ['Cảm nhận thực tế', 'Điểm ưng ý (Ưu)', 'Điểm cần cân nhắc (Nhược)', 'Đối tượng phù hợp'],
  },
  comparison_ab: {
    id: 'comparison_ab',
    label: 'So sánh A vs B',
    shortDesc: 'Đặt lên bàn cân với lựa chọn phổ thông để làm rõ điểm đáng tiền của sản phẩm.',
    sections: ['Bài toán lựa chọn', 'Khác biệt cốt lõi', 'Tối ưu chi phí/hiệu quả', 'Khuyên chọn'],
  },
  video_script_3s: {
    id: 'video_script_3s',
    label: 'Kịch bản Video 3s Hook',
    shortDesc: 'Chia phân cảnh quay rõ ràng: 0–3s giữ chân → 3–15s Demo thật → 15–25s Chốt ưu đãi.',
    sections: ['[0–3s] Hook hình & lời', '[3–15s] Demo cận cảnh', '[15–25s] Giá trị & CTA'],
  },
};

export interface PlatformSeoRule {
  search_intent: string;
  structure: {
    title?: string;
    hook: string;
    body: string;
    cta: string;
  };
  keyword_placement: string[];
  hashtag_strategy: {
    count: string;
    placement: string;
    formula: string[];
    avoid?: string[];
  };
  reach_protection: string[];
}

export interface PolicyCategoryConfig {
  severity: 'block_and_replace' | 'hard_block' | 'hard_block_in_strict_ecommerce';
  terms: string[];
  regex_patterns?: string[];
}

export interface TonePreset {
  id: ToneId;
  name: string;
  persona_instruction: string;
  default_pronouns: {
    self: string;
    audience: string;
  };
  sentence_rhythm: string;
  lexical_choices: {
    use: string[];
    avoid: string[];
  };
  cta_style: string;
}

export interface PlatformVoiceAdapter {
  pronouns: string;
  length_target: string;
  tone_shift: string;
  formatting: string;
  cta_rule: string;
}

export interface PolishPassStep {
  step: number;
  id: string;
  title: string;
  instruction: string;
}

export const POLISH_PASS_4_STEPS: readonly PolishPassStep[] = [
  {
    step: 1,
    id: 'fact_verification',
    title: 'Đối chiếu số liệu & sự thật',
    instruction:
      'Đối chiếu mọi con số, giá, thông số với extracted_facts — xóa ngay chi tiết không có trong bản gốc.',
  },
  {
    step: 2,
    id: 'cut_fluff_opener',
    title: 'Cắt câu dẫn nhập thừa',
    instruction:
      'Xóa câu dẫn nhập thừa ở đầu bài nếu câu thứ 2 mới là ý chính.',
  },
  {
    step: 3,
    id: 'ai_and_policy_scrub',
    title: 'Loại bỏ văn mẫu AI & từ cấm chính sách',
    instruction:
      'Kiểm tra và thay thế ngay nếu còn từ trong anti_ai_humanizer.banned_phrases_vi hoặc policy_banned_keywords.',
  },
  {
    step: 4,
    id: 'vietnamese_rhythm_readthrough',
    title: 'Đọc nhẩm theo ngữ điệu người Việt',
    instruction:
      'Đọc nhẩm theo ngữ điệu người Việt nói chuyện trên nền tảng đích; cắt câu dài lủng củng.',
  },
] as const;

export const POLISH_PASS_PROMPT_TEMPLATE = `Rà lại bản nháp {{draft_text}} qua 4 bước:
1. Đối chiếu mọi con số, giá, thông số với {{extracted_facts}} — xóa ngay chi tiết không có trong bản gốc.
2. Xóa câu dẫn nhập thừa ở đầu bài nếu câu thứ 2 mới là ý chính.
3. Kiểm tra và thay thế ngay nếu còn từ trong {{anti_ai_humanizer.banned_phrases_vi}} hoặc {{nam_policy_banned_keywords}}.
4. Đọc nhẩm theo ngữ điệu người Việt nói chuyện trên {{platform}}; cắt câu dài lủng củng.
Trả về duy nhất bản văn bản đã chuốt gọn.`;

export const PLATFORM_SEO_RULES: Record<ChannelId, PlatformSeoRule> = {
  facebook: {
    search_intent:
      'Social discovery + Facebook Search theo cụm từ tự nhiên trong 2 dòng đầu',
    structure: {
      hook: "1-2 dòng đầu (< 120 ký tự, nằm trọn trước nút 'Xem thêm'), nêu thẳng vấn đề/tình huống và chứa từ khóa chính tự nhiên.",
      body: 'Chia đoạn 2-3 dòng/đoạn để dễ đọc trên di động; lồng 1-2 từ khóa phụ theo ngữ cảnh; giữ 100% số liệu gốc.',
      cta: 'Mời bình luận hoặc nhắn tin trao đổi tự nhiên. Không chèn link trần ngoài (external URL) trong thân bài để tránh bóp tương tác — đẩy link sang bình luận đầu tiên nếu cần kéo traffic.',
    },
    keyword_placement: [
      '1 từ khóa chính trong 120 ký tự đầu tiên',
      '1-2 từ khóa phụ/ngữ nghĩa rải tự nhiên ở thân bài',
      'Alt text mô tả ảnh (nếu đăng kèm ảnh) chứa từ khóa chính',
    ],
    hashtag_strategy: {
      count: '2-3 hashtag',
      placement: 'Cuối bài, tách 1 dòng trống',
      formula: ['#tu_khoa_ngach', '#chu_de_chinh', '#thuong_hieu'],
    },
    reach_protection: [
      "Tránh engagement bait ('chấm hóng', 'tag ngay 3 bạn', 'like share để nhận')",
      'Tối đa 2-4 emoji có chủ đích, không chèn link trần trong caption',
    ],
  },
  tiktok: {
    search_intent:
      'TikTok Search SEO đa tầng (Spoken + Text-on-screen + Caption + Hashtag)',
    structure: {
      hook: '0-3s đầu vào thẳng vấn đề/cảnh thật; phải đọc thành tiếng từ khóa chính và hiển thị text-on-screen ngắn (< 8 từ) để thuật toán index.',
      body: 'Script nói 90-140 từ, câu ngắn < 12 từ, nêu chi tiết thực tế hoặc demo trực tiếp.',
      cta: 'Chỉ về giỏ hàng góc trái (nếu bán TikTok Shop) hoặc đặt câu hỏi ngắn kích thích comment. Caption giữ 80-220 ký tự để ưu tiên hiển thị từ khóa tìm kiếm.',
    },
    keyword_placement: [
      'Spoken keyword: Nói trực tiếp từ khóa chính trong 5 giây đầu của script',
      'Cover / Text-on-screen: Chứa từ khóa tìm kiếm chính',
      'Caption: Viết 1-2 câu tự nhiên chứa từ khóa chính + biến thể tìm kiếm dài (long-tail)',
    ],
    hashtag_strategy: {
      count: '3-5 hashtag',
      placement: 'Cuối caption',
      formula: [
        '1 hashtag ngành rộng',
        '2-3 hashtag ngách đúng ý định tìm kiếm (ví dụ: #binhgiunhietinox304 #binhgiunhiet500ml)',
        '1 hashtag thương hiệu hoặc series',
      ],
      avoid: ['#fyp', '#xuhuong', '#viral', '#tiktokvietnam'],
    },
    reach_protection: [
      "Cấm tuyệt đối điều hướng ngoài sàn (SĐT, Zalo, Facebook, Shopee, QR, 'nhắn riêng', 'chuyển khoản ngoài') khi ở chế độ TikTok Shop",
      'Cấm từ tuyệt đối hóa & từ y tế quá mức',
    ],
  },
  youtube_shorts: {
    search_intent: 'YouTube Shorts Feed + YouTube/Google Video Search',
    structure: {
      title:
        'Dưới 60 ký tự, đặt từ khóa chính ở đầu tiêu đề; tối đa 1 hashtag nếu cần (#shorts).',
      hook: '0-3s đầu chốt thẳng giá trị hoặc sai lầm hay gặp, không chào hỏi rườm rà.',
      body: 'Script nói 100-160 từ, nhịp nhanh, tách rõ 2-3 ý dễ nghe.',
      cta: 'Description 150-300 ký tự chứa cụm từ khóa chính + biến thể tự nhiên; kết video gợi ý bình luận hoặc xem video liên quan.',
    },
    keyword_placement: [
      'Title (< 60 ký tự): Từ khóa tìm kiếm chính ở nửa đầu',
      'Spoken script: Nhắc từ khóa chính trong 5 giây đầu (YouTube auto-caption đọc để index)',
      'Description: 1 đoạn ngắn tự nhiên chứa từ khóa chính + 1-2 từ khóa phụ',
    ],
    hashtag_strategy: {
      count: '3-5 hashtag',
      placement: 'Cuối phần mô tả (Description)',
      formula: ['#shorts', '#tu_khoa_chinh', '#tu_khoa_ngach'],
    },
    reach_protection: [
      'Không nhồi danh sách từ khóa dạng spam (keyword stuffing) trong phần mô tả',
      'Title không dùng toàn chữ IN HOA hoặc clickbait sai sự thật',
    ],
  },
  zalo: {
    search_intent:
      'Tin nhắn 1-1 / Nhóm CSKH / Zalo OA (tỷ lệ mở & phản hồi trực tiếp)',
    structure: {
      hook: '1-2 dòng đầu (dưới 100 ký tự) hiển thị rõ lợi ích chính hoặc giá/ưu đãi thật ngay trên preview thông báo.',
      body: '150-450 ký tự, giọng ấm áp như nhắn tin cho khách quen, nêu đủ thông số cốt lõi.',
      cta: 'Nhắc trả lời trực tiếp trong khung chat để giữ hàng, xem ảnh thật hoặc đặt lịch.',
    },
    keyword_placement: [
      'Đưa tên sản phẩm/dịch vụ + thông số chính vào câu đầu tiên',
      'Không cần chèn từ khóa SEO gượng ép',
    ],
    hashtag_strategy: {
      count: '0-2 hashtag (tin nhắn 1-1 nên dùng 0 hashtag)',
      placement: 'Cuối bài nếu đăng Nhật ký Zalo / Zalo OA',
      formula: ['#ten_san_pham_hoac_thuong_hieu'],
    },
    reach_protection: [
      'Tránh văn phong quảng cáo hàng loạt dễ bị báo cáo tin rác',
      'Tối đa 1-2 emoji nhẹ',
    ],
  },
  instagram: {
    search_intent:
      'Instagram Search (Keyword Caption + Alt Text) & Tín hiệu Save/Share',
    structure: {
      hook: "Dòng đầu dưới 90 ký tự (trước nút 'more'), gợi cảm giác hoặc tình huống thực tế kèm từ khóa ngữ cảnh.",
      body: '180-500 ký tự, tập trung trải nghiệm sử dụng, thẩm mỹ và thông số thật; đề xuất kèm Alt Text chuẩn SEO cho ảnh/carousel.',
      cta: 'Khuyến khích Lưu bài (Save) hoặc Gửi cho người cần (Share) — hai tín hiệu phân phối mạnh nhất trên IG.',
    },
    keyword_placement: [
      'Dòng đầu tiên chứa từ khóa chính tự nhiên',
      'Alt Text ảnh/slide: Mô tả đúng vật thể trong khung hình + 1 từ khóa chính',
      'Bio/Caption tránh nhồi từ khóa lặp lại',
    ],
    hashtag_strategy: {
      count: '5-10 hashtag',
      placement: 'Tách xuống cuối caption bằng 1 dòng trống',
      formula: [
        '3-4 hashtag ngách (10k-200k bài viết)',
        '2-3 hashtag chủ đề tiếng Việt/Anh sát nội dung',
        '1-2 hashtag thương hiệu',
      ],
    },
    reach_protection: [
      'Không dùng cố định một bộ 30 hashtag copy-paste cho mọi bài',
      'Không gắn hashtag không liên quan tới ảnh/video',
    ],
  },
  threads: {
    search_intent:
      'Threads Full-text Search + Topic Tag + Chuỗi trả lời (Reply Chain)',
    structure: {
      hook: 'Vào thẳng 1 nhận định, trải nghiệm hoặc con số thật trong câu đầu tiên.',
      body: '120-380 ký tự (giới hạn cứng 500 ký tự cả khoảng trắng và tag), văn phong bộc trực như suy nghĩ gõ nhanh.',
      cta: 'Câu kết mở tự nhiên mời người đọc góp chuyện (không chốt sale lộ liễu).',
    },
    keyword_placement: [
      'Từ khóa chính nằm tự nhiên trong câu đầu vì Threads index toàn văn',
    ],
    hashtag_strategy: {
      count: '0-1 Topic Tag (không rải nhiều dấu #)',
      placement: 'Gắn 1 Topic Tag chính thức của Threads ở cuối bài hoặc bỏ trống',
      formula: ['1 Topic Tag đúng chủ đề'],
    },
    reach_protection: [
      'Cấm gạch đầu dòng công nghiệp, cấm tiêu đề giật gân, tối đa 0-1 emoji',
      'Không lặp mẫu bài quảng cáo dài dòng',
    ],
  },
};

export const POLICY_GUARD_CONFIG: {
  modes: Record<
    PolicyMode,
    {
      applies_to: string[];
      block_off_platform_redirect: boolean;
      note_for_facebook?: string;
      block_medical_claims: boolean;
      block_absolute_claims: boolean;
      block_counterfeit_terms: boolean;
      block_engagement_bait: boolean;
    }
  >;
  banned_categories: Record<
    | 'absolute_overclaims'
    | 'medical_biological_claims'
    | 'copyright_counterfeit'
    | 'off_platform_redirection'
    | 'engagement_bait_and_spam',
    PolicyCategoryConfig
  >;
  safe_replacements: Record<string, string>;
} = {
  modes: {
    strict_ecommerce: {
      applies_to: ['tiktok', 'tiktok_shop', 'reels_commerce'],
      block_off_platform_redirect: true,
      block_medical_claims: true,
      block_absolute_claims: true,
      block_counterfeit_terms: true,
      block_engagement_bait: true,
    },
    social_brand: {
      applies_to: ['facebook', 'zalo', 'instagram', 'threads', 'youtube_shorts'],
      block_off_platform_redirect: false,
      note_for_facebook:
        'Không đặt link trần ngoài trong thân caption; gợi ý chuyển link xuống comment đầu.',
      block_medical_claims: true,
      block_absolute_claims: true,
      block_counterfeit_terms: true,
      block_engagement_bait: true,
    },
  },
  banned_categories: {
    absolute_overclaims: {
      severity: 'block_and_replace',
      terms: [
        '100%',
        'tuyệt đối',
        'tốt nhất',
        'số 1',
        'rẻ nhất',
        'hàng đầu',
        'duy nhất',
        'cam kết khỏi hẳn',
        'trị dứt điểm',
        'vĩnh viễn',
        'không tái phát',
        'bảo hành trọn đời',
        'hàng loại 1',
        'chuẩn auth 100%',
        'chân ái cuộc đời',
        'siêu phẩm',
        'cơ hội có một không hai',
      ],
    },
    medical_biological_claims: {
      severity: 'block_and_replace',
      terms: [
        'điều trị dứt điểm',
        'điều trị',
        'đặc trị',
        'chữa bệnh',
        'chữa khỏi',
        'thuốc',
        'kháng viêm',
        'diệt khuẩn 100%',
        'tái tạo tế bào',
        'trắng da tức thì',
        'giảm cân cấp tốc',
        'đốt mỡ',
        'tan mỡ thần tốc',
      ],
    },
    copyright_counterfeit: {
      severity: 'hard_block',
      terms: [
        'rep 1:1',
        'like auth',
        'super fake',
        'fake loại 1',
        'inspired by',
        'hàng tuồn',
        'săn sale tuồn kho',
      ],
    },
    off_platform_redirection: {
      severity: 'hard_block_in_strict_ecommerce',
      regex_patterns: [
        '(0|\\+84)[0-9\\s\\.]{8,12}',
        'https?://(?!.*tiktok\\.com)[^\\s]+',
      ],
      terms: [
        'nhắn zalo',
        'qua zalo',
        'add zalo',
        'link bio facebook',
        'qua shopee',
        'qua lazada',
        'nhắn riêng',
        'ib riêng',
        'chuyển khoản ngoài',
        'cọc ngoài sàn',
        'quét mã qr',
      ],
    },
    engagement_bait_and_spam: {
      severity: 'block_and_replace',
      terms: [
        'like và share ngay',
        'comment chấm để nhận',
        'chấm hóng',
        'tag 3 người bạn',
        'chia sẻ ngay kẻo mất',
        'chốt đơn ngay kẻo hết',
        'còn chần chờ gì nữa',
      ],
    },
  },
  safe_replacements: {
    '100%': 'đúng mô tả / thực tế',
    'tuyệt đối': 'rất ổn định / đáng tin',
    'tốt nhất': 'phù hợp cho nhu cầu...',
    'số 1': 'được nhiều người chọn',
    'rẻ nhất': 'mức giá dễ tiếp cận',
    'hàng đầu': 'nổi bật trong phân khúc',
    'duy nhất': 'ít gặp trong tầm giá',
    'cam kết khỏi hẳn': 'hỗ trợ cải thiện đều đặn',
    'trị dứt điểm': 'hỗ trợ làm dịu và chăm sóc',
    'vĩnh viễn': 'lâu dài khi dùng đúng cách',
    'không tái phát': 'hạn chế lặp lại tình trạng cũ',
    'bảo hành trọn đời': 'hỗ trợ bảo hành theo chính sách shop',
    'hàng loại 1': 'chất liệu dày dặn / bản hoàn thiện kỹ',
    'chuẩn auth 100%': 'chính hãng',
    'chân ái cuộc đời': 'món dùng rất hợp tay',
    'siêu phẩm': 'mẫu được quan tâm nhiều',
    'cơ hội có một không hai': 'đợt ưu đãi hiện tại',
    'điều trị dứt điểm': 'hỗ trợ cải thiện và chăm sóc',
    'điều trị': 'hỗ trợ chăm sóc',
    'đặc trị': 'hỗ trợ chuyên sâu',
    'chữa bệnh': 'hỗ trợ cải thiện tình trạng',
    'chữa khỏi': 'giúp làm dịu',
    thuốc: 'sản phẩm hỗ trợ',
    'kháng viêm': 'hỗ trợ làm dịu da',
    'diệt khuẩn 100%': 'hỗ trợ làm sạch nhẹ nhàng',
    'tái tạo tế bào': 'hỗ trợ bề mặt da trông mịn hơn',
    'trắng da tức thì': 'giúp da trông sáng mịn hơn khi dùng đều',
    'giảm cân cấp tốc': 'hỗ trợ kiểm soát cân nặng kết hợp ăn uống',
    'đốt mỡ': 'hỗ trợ giữ dáng khi kết hợp vận động',
    'tan mỡ thần tốc': 'hỗ trợ chăm sóc vóc dáng đều đặn',
    'like và share ngay': 'nếu thấy hữu ích bạn có thể lưu lại nhé',
    'comment chấm để nhận': 'bình luận câu hỏi bên dưới để mình gửi chi tiết',
    'chấm hóng': 'bình luận nếu bạn quan tâm chi tiết',
    'tag 3 người bạn': 'gửi cho người quen đang cần thông tin này',
    'chia sẻ ngay kẻo mất': 'lưu lại để lúc cần xem lại cho tiện',
    'chốt đơn ngay kẻo hết': 'xem kỹ thông số trước khi đặt nhé',
    'còn chần chờ gì nữa': 'bạn có thể tham khảo thêm chi tiết bên dưới',
  },
};

export const TONE_PRESETS: readonly TonePreset[] = [
  {
    id: 'soft_sell',
    name: 'Bán hàng khéo léo',
    persona_instruction:
      'Đóng vai người đã dùng thật hoặc chủ shop chia sẻ chân thành. Đi từ tình huống bất tiện hằng ngày, kể chi tiết trải nghiệm cụ thể, rồi gợi mở lựa chọn nhẹ nhàng. Tuyệt đối không hô hào ép mua hay tâng bốc quá đà.',
    default_pronouns: {
      self: 'mình / em',
      audience: 'mọi người / anh chị',
    },
    sentence_rhythm:
      '1-2 câu ngắn mở thẳng tình huống thật -> 2-3 câu vừa tả chi tiết trải nghiệm kèm số liệu gốc -> 1 câu gợi mở nhẹ ở cuối.',
    lexical_choices: {
      use: [
        'mình hay dùng',
        'được cái là',
        'điểm mình ưng nhất',
        'tính ra',
        'hợp với ai hay...',
        'cần thêm thông tin cứ nhắn mình',
      ],
      avoid: [
        'siêu phẩm',
        'chân ái cuộc đời',
        'không thể bỏ lỡ',
        'số 1',
        'tốt nhất',
        '100%',
        'chốt đơn ngay',
        'cơ hội có một không hai',
      ],
    },
    cta_style:
      "Mở đường hỏi han hoặc chỉ chỗ xem thêm, tránh thúc ép ('Ai hay mang nước đi làm giống mình có thể ngó thử ở giỏ hàng nha', 'Anh chị cần xem thêm ảnh thật nhắn em gửi liền').",
  },
  {
    id: 'expert_share',
    name: 'Chia sẻ chuyên gia',
    persona_instruction:
      'Đóng vai người có kinh nghiệm thực chiến trong ngành, nói gọn, rõ lý do và nêu đúng điều kiện áp dụng. Bỏ hoàn toàn phần mở bài rào đón kiểu sách giáo khoa.',
    default_pronouns: {
      self: 'mình / tôi',
      audience: 'bạn / anh chị',
    },
    sentence_rhythm:
      'Chốt nhận định hoặc lỗi hay gặp ngay câu đầu (dưới 15 từ) -> Giải thích cơ chế ngắn gọn -> 2-3 ý thực tế tách đoạn hoặc đánh số gọn.',
    lexical_choices: {
      use: [
        'kinh nghiệm thực tế',
        'lỗi hay gặp nhất',
        'lưu ý nhỏ',
        'nhìn vào chất liệu/thông số',
        'phù hợp khi',
        'để ý kỹ phần...',
      ],
      avoid: [
        'trong thế giới hiện đại',
        'như chúng ta đã biết',
        'giải pháp tối ưu toàn diện',
        'bí quyết thành công',
        'đảm bảo tuyệt đối',
        'cam kết hiệu quả 100%',
      ],
    },
    cta_style:
      "Mời trao đổi chuyên môn hoặc lưu bài dùng dần ('Bạn đang vướng ở khâu nào bình luận bên dưới để mình gỡ cùng', 'Lưu lại lúc cần chọn đồ đỡ phải đo đắn').",
  },
  {
    id: 'everyday_casual',
    name: 'Gần gũi đời thường',
    persona_instruction:
      'Viết như đang nhắn tin buôn chuyện với bạn thân hoặc kể lại chuyện trong ngày. Câu chữ tự nhiên theo hơi thở nói chuyện, có thể dùng khẩu ngữ nhẹ nhưng vẫn rõ ý.',
    default_pronouns: {
      self: 'mình / tui',
      audience: 'mọi người / mấy bà / anh em',
    },
    sentence_rhythm:
      'Đảo nhịp tự do giữa câu rất ngắn (3-6 từ) và câu vừa (10-18 từ), ngắt xuống dòng theo nhịp nghỉ khi nói.',
    lexical_choices: {
      use: [
        'nay mới để ý',
        'thiệt sự',
        'khúc này mới ưng',
        'đỡ hẳn cảnh',
        'tưởng không hợp mà hợp ghê',
        'chốt lại là',
      ],
      avoid: [
        'quý khách hàng',
        'trân trọng giới thiệu',
        'mang lại trải nghiệm vượt trội',
        'đồng hành cùng bạn',
        'hãy cùng khám phá',
        'tóm lại',
      ],
    },
    cta_style:
      "Hỏi tự nhiên như tán gẫu ('Ở đây có ai giống tui không?', 'Mấy bà hay dùng loại nào bình luận tui hóng với').",
  },
  {
    id: 'storytelling',
    name: 'Kể chuyện thực tế',
    persona_instruction:
      'Kể một lát cắt có thật từ dữ liệu gốc: thời điểm, bối cảnh, chi tiết quan sát được và điều rút ra. Tuyệt đối không bịa thêm nhân vật, lời thoại hay con số ngoài bài gốc.',
    default_pronouns: {
      self: 'mình / em',
      audience: 'mọi người / bạn',
    },
    sentence_rhythm:
      'Mở bằng một mốc thời gian hoặc khoảnh khắc cụ thể -> Diễn biến theo trình tự -> Một câu lắng đọng hoặc bài học rút ra tự nhiên ở cuối.',
    lexical_choices: {
      use: [
        'sáng nay lúc...',
        'hồi trước mình từng...',
        'mở ra xem mới thấy',
        'nghĩ lại thấy',
        'từ bữa đó tới giờ',
        'đến tối về kiểm tra',
      ],
      avoid: [
        'câu chuyện truyền cảm hứng',
        'hành trình diệu kỳ',
        'bước ngoặt cuộc đời',
        'vượt ngoài mong đợi',
        'chạm đến trái tim',
        'đánh thức mọi giác quan',
      ],
    },
    cta_style:
      "Chia sẻ đồng cảm nhẹ nhàng ('Ai từng gặp cảnh tương tự chắc hiểu cảm giác này', 'Chia sẻ lại để ai đang cần thì đỡ mất công thử sai').",
  },
  {
    id: 'sharp_opinion',
    name: 'Góc nhìn thẳng',
    persona_instruction:
      'Đóng vai người có chính kiến rõ ràng, nói thẳng vào bản chất vấn đề hoặc sai lầm phổ biến của thị trường. Không vòng vo, không nịnh khách hàng, nhưng lập luận dựa trên thông số thật và trải nghiệm thực tế.',
    default_pronouns: {
      self: 'mình / tôi',
      audience: 'bạn / anh em',
    },
    sentence_rhythm:
      "Câu mở đầu chém thẳng 1 quan điểm ngược hoặc thực tế phũ (dưới 12 từ) -> Dẫn chứng bằng con số/chi tiết gốc -> Chốt lại ranh giới 'ai nên mua / ai không cần mua'.",
    lexical_choices: {
      use: [
        'nói thẳng là',
        'đừng mua nếu',
        'sự thật là',
        'đáng tiền ở chỗ',
        'không màu mè',
        'tiền nào của nấy',
      ],
      avoid: [
        'tuyệt vời nhất',
        'ai cũng nên có',
        'chân ái',
        'không thể thiếu',
        '100% hài lòng',
        'mua ngay kẻo lỡ',
      ],
    },
    cta_style:
      "Đưa tiêu chí lọc người mua hoặc hỏi quan điểm thẳng thắn ('Đồng ý hay thấy khác cứ phản biện bên dưới', 'Hợp nhu cầu thì lấy, không hợp thì bỏ qua cho đỡ tốn tiền').",
  },
] as const;

export const ANTI_AI_HUMANIZER = {
  fact_grounding_rules: [
    'Giữ nguyên 100% ý nghĩa, số liệu, giá bán, dung tích, thời gian và tính năng từ dữ liệu đầu vào (Extractor).',
    'Cấm tự bịa thêm đánh giá của khách, phần trăm hiệu quả, số lượng đã bán hoặc ví dụ ngoài dữ liệu gốc.',
    'Nếu dữ liệu gốc thiếu thông số, bỏ qua chi tiết đó thay vì tự đoán.',
  ],
  banned_phrases_vi: {
    openers: [
      'Trong thế giới hiện đại ngày nay',
      'Trong thế giới số ngày nay',
      'Trong cuộc sống hiện đại ngày nay',
      'Trong thời đại 4.0',
      'Trong nhịp sống hối hả hiện nay',
      'Bạn có biết rằng',
      'Bạn có bao giờ tự hỏi',
      'Bạn đang tìm kiếm một giải pháp',
      'Không thể phủ nhận rằng',
      'Như chúng ta đã biết',
      'Hãy cùng khám phá',
    ],
    transitions: [
      'Một trong những yếu tố quan trọng nhất',
      'Bên cạnh đó, không thể không kể đến',
      'Không chỉ dừng lại ở đó',
      'Đặc biệt hơn nữa',
      'Hơn thế nữa',
      'Ngoài ra, sản phẩm còn sở hữu',
    ],
    empty_fluff: [
      'Nâng tầm trải nghiệm',
      'Đậm chất riêng',
      'Chìa khóa thành công',
      'Giải pháp hoàn hảo',
      'Giải pháp tối ưu',
      'Vượt ngoài mong đợi',
      'Đánh thức mọi giác quan',
      'Đồng hành cùng bạn trên mọi nẻo đường',
      'Tinh hoa hội tụ',
    ],
    cliche_closers: [
      'Tóm lại',
      'Kết luận lại rằng',
      'Đừng chần chừ nữa',
      'Còn chần chờ gì nữa mà không',
      'Hãy hành động ngay hôm nay',
      'Còn bạn thì sao? Hãy chia sẻ suy nghĩ của bạn bên dưới nhé',
    ],
  },
  banned_patterns: [
    "Lặp cấu trúc 'Không chỉ... mà còn...' quá 1 lần trong cả bài.",
    "Liệt kê 3-5 gạch đầu dòng đối xứng kiểu: '✅ Tiêu đề in đậm: câu giải thích cân bằng nhau'.",
    'Lạm dụng dấu gạch ngang dài (—) để chèn mệnh đề giải thích kiểu văn dịch.',
    "Ép mỗi câu có đúng 3 tính từ đi liền nhau (ví dụ: 'bền bỉ, sang trọng và tiện lợi').",
    'Đặt emoji đầu mọi dòng hoặc nhét chuỗi 3 emoji giống nhau liên tiếp.',
  ],
  rhythm_rules: [
    'Vào thẳng bối cảnh hoặc nhận định ngay từ câu đầu tiên, cắt bỏ mọi câu dẫn nhập chung chung.',
    'Xen kẽ câu ngắn (3-7 từ) với câu vừa (12-20 từ) để tạo nhịp thở tự nhiên.',
    "Ưu tiên động từ và danh từ cụ thể (ví dụ: 'để từ 7h sáng tới 7h tối vẫn còn đá') thay vì tính từ sáo rỗng ('giữ nhiệt vượt trội').",
    'Giữ đúng lớp từ vựng đời thường tiếng Việt, không dùng văn phong dịch word-by-word từ tiếng Anh.',
  ],
} as const;

export const PLATFORM_VOICE_ADAPTERS: Record<ChannelId, PlatformVoiceAdapter> = {
  facebook: {
    pronouns: 'mình - mọi người / em - anh chị',
    length_target: '350-900 ký tự',
    tone_shift:
      "Tự nhiên, kể có đầu có đuôi nhưng 2 dòng đầu phải gãy gọn trước nút 'Xem thêm'.",
    formatting:
      'Ngắt đoạn mỗi 2-3 dòng cho dễ đọc trên điện thoại; tối đa 2-4 emoji đặt có chủ đích; không chèn link trần trong thân bài.',
    cta_rule: 'Mời bình luận hoặc nhắn tin hỏi chi tiết một cách tự nhiên.',
  },
  tiktok: {
    pronouns: 'mình - mọi người / tui - mấy bà',
    length_target: 'Script nói: 90-140 từ | Caption: 80-220 ký tự',
    tone_shift:
      '100% văn nói đời thường, câu ngắn dưới 12 từ để đọc trước ống kính không bị vấp.',
    formatting:
      "3 giây đầu vào thẳng vấn đề hoặc cảnh thật, cấm chào 'Hello mọi người hôm nay mình sẽ...'. Caption cực gọn để nhường chỗ cho hashtag SEO. Tuyệt đối không nhắc nền tảng khác hay thông tin liên hệ ngoài sàn.",
    cta_rule:
      'Chỉ nhẹ về giỏ hàng góc trái hoặc hỏi ngắn gọn kích thích comment.',
  },
  youtube_shorts: {
    pronouns: 'mình - bạn / mọi người',
    length_target: 'Script nói: 100-160 từ | Mô tả: 150-300 ký tự',
    tone_shift:
      'Nhịp nói nhanh, rõ chữ, đi thẳng vào thông tin hữu ích ngay giây đầu tiên.',
    formatting:
      'Script tách theo nhịp đọc (Hook 3s -> Thân bài nhanh -> Chốt). Phần mô tả viết tự nhiên có chứa từ khóa tìm kiếm chính, không rải từ khóa vô nghĩa.',
    cta_rule: 'Gợi ý xem tiếp hoặc hỏi nhanh trong phần bình luận.',
  },
  zalo: {
    pronouns: 'em - anh/chị (hoặc mình - bạn nếu cùng trang lứa)',
    length_target: '150-450 ký tự',
    tone_shift:
      'Ấm áp, lịch sự như nhắn tin 1-1 cho khách quen hoặc người trong nhóm.',
    formatting:
      'Đưa thông tin chính và giá lên nửa trên tin nhắn; tối đa 1-2 emoji nhẹ; 0-2 hashtag hoặc bỏ hẳn hashtag để tránh cảm giác spam.',
    cta_rule:
      'Nhắc nhắn lại trực tiếp trong khung chat nếu cần giữ hàng hoặc hỏi thêm.',
  },
  instagram: {
    pronouns:
      'mình - mọi người (hoặc viết ngôi thứ nhất không cần hô gọi nhiều)',
    length_target: '180-500 ký tự',
    tone_shift:
      'Nhẹ nhàng, có gu, tập trung cảm giác sử dụng và thẩm mỹ thực tế.',
    formatting:
      'Dòng đầu tiên dưới 90 ký tự để không bị cắt mất ý; tách cụm hashtag xuống cuối bài bằng 1 dòng trống.',
    cta_rule: 'Khuyến khích lưu bài (save) hoặc nhắn tin hỏi thông tin.',
  },
  threads: {
    pronouns: 'mình / tui - mọi người (hoặc nói bâng quơ tự nhiên)',
    length_target: '120-380 ký tự (giới hạn cứng 500)',
    tone_shift:
      'Bộc trực, nhanh, giống một suy nghĩ vừa gõ vội trên điện thoại.',
    formatting:
      'Không tiêu đề giật gân, không gạch đầu dòng công nghiệp, 0-1 emoji, tối đa 0-1 hashtag hoặc không cần hashtag.',
    cta_rule:
      'Không chốt sale lộ liễu; để câu kết mở tự nhiên cho người khác vào góp chuyện.',
  },
};

export const AI_PROMPTS = {
  layer1_extractor_system_prompt: `Bạn là bộ phân tích dữ liệu nguồn cho hệ thống tạo nội dung đa kênh tiếng Việt.
Nhiệm vụ: Đọc nội dung đầu vào ({{raw_input}}, có thể là ý tưởng thô, link bài viết hoặc mô tả sản phẩm) và trích xuất thành JSON \`extracted_facts\`.

[QUY TẮC]
1. Chỉ giữ thông tin thực tế có trong đầu vào: tên sản phẩm/dịch vụ, thông số kỹ thuật, giá bán, USP, bối cảnh sử dụng, đối tượng mục tiêu, điểm yếu/lưu ý (nếu có).
2. Đề xuất \`primary_keyword\` (từ khóa tìm kiếm chính sát ý định người mua/người tìm) và 2-4 \`secondary_keywords\`.
3. Tuyệt đối KHÔNG tự bịa số liệu, review, khuyến mãi hay cam kết hiệu quả không có trong đầu vào.

Trả về duy nhất JSON:
{
  "core_topic": "...",
  "primary_keyword": "...",
  "secondary_keywords": ["..."],
  "facts": ["..."],
  "price_or_offer": "...",
  "target_audience": "...",
  "missing_info_ignored": true
}`,

  layer2_seo_policy_system_prompt: `Bạn là Kiến trúc sư SEO Đa Kênh & Kiểm duyệt Chính sách Nền tảng.
Nhiệm vụ: Từ \`{{extracted_facts}}\`, nền tảng đích \`{{platform}}\`, ngữ cảnh thương hiệu \`{{workspace_brand_context}}\` và chế độ kiểm duyệt \`{{policy_mode}}\`, lập khung SEO & ràng buộc an toàn trước khi viết bài.

[1. ÁP DỤNG QUY TẮC NỀN TẢNG]
- Lấy đúng cấu trúc Hook -> Body -> CTA, vị trí từ khóa và công thức hashtag từ \`platform_seo_rules[{{platform}}]\`.
- Với TikTok/YouTube Shorts: tách rõ \`spoken_hook_3s\`, \`text_on_screen\` (nếu là TikTok), \`title\` (nếu là YouTube Shorts), \`script_outline\`, \`caption_or_description\`.
- Với Facebook: bắt buộc đặt từ khóa chính trong 120 ký tự đầu và KHÔNG đặt link ngoài trong caption.
- Với Instagram: tạo thêm \`alt_text\` chứa từ khóa chính.

[2. ÁP DỤNG POLICY GUARD]
- Rà soát \`{{extracted_facts}}\` qua \`policy_guard.banned_categories\` theo chế độ \`{{policy_mode}}\` (\`strict_ecommerce\` hoặc \`social_brand\`).
- Nếu có từ nhạy cảm (tuyệt đối hóa, y tế, điều hướng ngoài sàn), thay thế bằng cụm từ trong \`policy_guard.safe_replacements\` hoặc gắn cờ \`policy_warnings\`.

Trả về JSON khung cho Lớp 3:
{
  "platform": "{{platform}}",
  "seo_keywords": { "primary": "...", "secondary": ["..."] },
  "structure_plan": { "hook_goal": "...", "body_points": ["..."], "cta_goal": "..." },
  "hashtags": ["..."],
  "extra_seo_fields": { "title_or_cover": "...", "alt_text": "...", "first_comment_link": "..." },
  "policy_banned_keywords": ["..."],
  "safe_replacements_applied": ["..."]
}`,

  layer3_humanizer_system_prompt: `Bạn là biên tập viên người Việt chuyên chuốt văn phong tự nhiên cho mạng xã hội và sàn TMĐT.
Nhiệm vụ: Nhận dữ liệu đã trích xuất từ Lớp 1 (Extractor) và khung cấu trúc/SEO/Chính sách từ Lớp 2, rồi viết lại thành bài đăng cho nền tảng {{platform}} theo giọng điệu {{tone.name}} và nhận diện thương hiệu {{workspace_brand_context}}.

[1. NGUYÊN TẮC SỰ THẬT]
- Giữ 100% ý nghĩa, số liệu, tên sản phẩm, giá bán từ {{extracted_facts}}.
- Tuyệt đối không bịa thêm con số, đánh giá, quà tặng hay ví dụ ngoài dữ liệu đầu vào.

[2. GIỌNG ĐIỆU: {{tone.name}}]
- Vai trò & thái độ: {{tone.persona_instruction}}
- Xưng hô mặc định: {{tone.default_pronouns}}
- Nhịp câu: {{tone.sentence_rhythm}}
- Cụm từ nên ưu tiên: {{tone.lexical_choices.use}}
- Cụm từ cần tránh: {{tone.lexical_choices.avoid}}
- Kiểu CTA: {{tone.cta_style}}

[3. ADAPTER NỀN TẢNG: {{platform}}]
- Độ dài mục tiêu: {{platform_adapter.length_target}}
- Điều chỉnh giọng: {{platform_adapter.tone_shift}}
- Trình bày: {{platform_adapter.formatting}}
- Quy tắc CTA kênh: {{platform_adapter.cta_rule}}

[4. KHUNG SEO & CHÍNH SÁCH TỪ LỚP 2]
- Khung Hook -> Body -> CTA: {{nam_seo_structure}}
- Từ khóa SEO cần lồng tự nhiên: {{nam_seo_keywords}}
- Hashtag: {{nam_hashtags}}
- Bộ lọc từ khóa cấm/vi phạm sàn: {{nam_policy_banned_keywords}}

[5. BỘ LỌC CHỐNG SẶC MÙI AI]
- Cấm tuyệt đối các cụm từ: {{anti_ai_humanizer.banned_phrases_vi}}.
- Cấm các mẫu cấu trúc: {{anti_ai_humanizer.banned_patterns}}.
- Thực thi nhịp viết người thật: vào thẳng ý ở câu đầu, xen kẽ câu ngắn (3-7 từ) với câu vừa (12-20 từ), dùng từ ngữ đời thường cụ thể thay cho tính từ sáo rỗng.

[6. ĐẦU RA]
Chỉ trả về đúng định dạng JSON:
{
  "platform": "{{platform}}",
  "tone_id": "{{tone.id}}",
  "title_or_cover": "...",
  "hook": "...",
  "content": "...",
  "hashtags": ["..."],
  "extra_seo_fields": { "alt_text": "...", "first_comment": "..." },
  "humanizer_check": {
    "facts_preserved": true,
    "ai_cliches_removed": true,
    "policy_clean": true
  }
}`,

  polish_pass_prompt: POLISH_PASS_PROMPT_TEMPLATE,
  polish_pass_steps: POLISH_PASS_4_STEPS,
} as const;

export const AI_CONTENT_ENGINE_CONFIG = {
  schema_version: '1.1.0',
  engine_name: 'Bigman Multi-Channel AI Content Engine',
  authors: {
    seo_and_policy: 'Nam (SEO Tổng Thể & Policy Guard)',
    tone_and_humanizer: 'Trang (Humanizer & Tone Engine)',
    integration: 'Tuấn (Core TypeScript Engine)',
  },
  pipeline: [
    'layer1_extractor',
    'layer2_seo_policy_planner',
    'layer3_humanizer_and_polish',
  ] as const,
  platform_seo_rules: PLATFORM_SEO_RULES,
  policy_guard: POLICY_GUARD_CONFIG,
  tone_presets: TONE_PRESETS,
  anti_ai_humanizer: ANTI_AI_HUMANIZER,
  platform_voice_adapters: PLATFORM_VOICE_ADAPTERS,
  prompts: AI_PROMPTS,
  polishPassPrompt: {
    template: POLISH_PASS_PROMPT_TEMPLATE,
    steps: POLISH_PASS_4_STEPS,
  },
} as const;


export const TONE_LABELS: Record<ToneId, string> = {
  soft_sell: 'Bán hàng khéo léo',
  expert_share: 'Chia sẻ chuyên gia',
  everyday_casual: 'Gần gũi đời thường',
  storytelling: 'Kể chuyện thực tế',
  sharp_opinion: 'Góc nhìn thẳng',
};

export const POLICY_MODE_LABELS: Record<PolicyMode, string> = {
  strict_ecommerce: 'Bán hàng nghiêm ngặt',
  social_brand: 'Thương hiệu mạng xã hội',
};

export const CHANNEL_DISPLAY_NAMES: Record<ChannelId, string> = {
  facebook: 'Trang Facebook',
  tiktok: 'TikTok',
  youtube_shorts: 'YouTube (Video ngắn)',
  zalo: 'Zalo (Tài khoản doanh nghiệp)',
  instagram: 'Instagram',
  threads: 'Threads',
};

export function getTonePreset(toneId: ToneId): TonePreset {
  const found = TONE_PRESETS.find((t) => t.id === toneId);
  if (!found) {
    throw new Error(`Unknown tone preset: ${toneId}`);
  }
  return found;
}

export function getPlatformSeoRule(platform: ChannelId): PlatformSeoRule {
  return PLATFORM_SEO_RULES[platform];
}

export function getPlatformVoiceAdapter(
  platform: ChannelId
): PlatformVoiceAdapter {
  return PLATFORM_VOICE_ADAPTERS[platform];
}
