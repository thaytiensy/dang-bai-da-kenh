import { NextRequest, NextResponse } from 'next/server';
import { isSafeInternetUrl } from '@/core/security/ssrf-guard';

export const dynamic = 'force-dynamic';

function extractTagContent(html: string, regex: RegExp): string | null {
  const match = html.match(regex);
  if (!match) return null;
  const content = match[1] || match[2] || match[3];
  if (!content) return null;
  return decodeHtmlEntities(content.trim());
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function resolveUrl(baseUrl: string, relativeOrAbsolute: string): string {
  try {
    return new URL(relativeOrAbsolute, baseUrl).toString();
  } catch {
    return relativeOrAbsolute;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const targetUrl = (body.url || '').trim();

    if (!targetUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Vui lòng cung cấp đường dẫn web hợp lệ (URL).',
          },
        },
        { status: 400 }
      );
    }

    // Kiểm tra bảo mật SSRF
    const safety = isSafeInternetUrl(targetUrl);
    if (!safety.safe) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'SSRF_BLOCKED',
            message: `[Bảo vệ SSRF] ${safety.reason}`,
          },
        },
        { status: 403 }
      );
    }

    const normalizedUrl = safety.normalizedUrl!;

    // Tải HTML từ trang web ngoài với timeout 8 giây
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let html = '';
    let responseStatus = 200;
    try {
      const response = await fetch(normalizedUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 (OmniPostStudioBot/1.0)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });

      responseStatus = response.status;
      if (!response.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: 'FETCH_FAILED',
              message: `Trang web đích phản hồi mã lỗi HTTP ${response.status}`,
            },
          },
          { status: 422 }
        );
      }

      // Giới hạn đọc tối đa 512KB để tối ưu bộ nhớ
      const reader = response.body?.getReader();
      if (reader) {
        let receivedBytes = 0;
        const chunks: Uint8Array[] = [];
        const maxBytes = 512 * 1024;

        while (true) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          receivedBytes += value.length;
          if (receivedBytes >= maxBytes) {
            reader.cancel();
            break;
          }
        }
        const concatenated = new Uint8Array(receivedBytes);
        let offset = 0;
        for (const chunk of chunks) {
          concatenated.set(chunk, offset);
          offset += chunk.length;
        }
        html = new TextDecoder('utf-8').decode(concatenated);
      } else {
        html = await response.text();
      }
    } catch (fetchErr) {
      const isAbort = (fetchErr as Error).name === 'AbortError';
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
            message: isAbort
              ? 'Hết thời gian chờ phản hồi từ trang web (vượt quá 8 giây).'
              : `Không thể kết nối đến trang web: ${(fetchErr as Error).message}`,
          },
        },
        { status: 504 }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    // Trích xuất metadata (OpenGraph, Twitter Cards, Standard Meta)
    const ogTitle =
      extractTagContent(html, /<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i) ||
      extractTagContent(html, /<meta\s+content=["']([^"']+)["']\s+property=["']og:title["']/i);

    const twitterTitle =
      extractTagContent(html, /<meta\s+name=["']twitter:title["']\s+content=["']([^"']+)["']/i) ||
      extractTagContent(html, /<meta\s+content=["']([^"']+)["']\s+name=["']twitter:title["']/i);

    const docTitle = extractTagContent(html, /<title[^>]*>([^<]+)<\/title>/i);

    const finalTitle = ogTitle || twitterTitle || docTitle || 'Bài viết từ ' + new URL(normalizedUrl).hostname;

    const ogDescription =
      extractTagContent(html, /<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i) ||
      extractTagContent(html, /<meta\s+content=["']([^"']+)["']\s+property=["']og:description["']/i);

    const metaDescription =
      extractTagContent(html, /<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i) ||
      extractTagContent(html, /<meta\s+content=["']([^"']+)["']\s+name=["']description["']/i);

    const finalDescription = ogDescription || metaDescription || '';

    const ogImage =
      extractTagContent(html, /<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i) ||
      extractTagContent(html, /<meta\s+content=["']([^"']+)["']\s+property=["']og:image["']/i) ||
      extractTagContent(html, /<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']/i);

    const resolvedImage = ogImage ? resolveUrl(normalizedUrl, ogImage) : null;

    const siteName =
      extractTagContent(html, /<meta\s+property=["']og:site_name["']\s+content=["']([^"']+)["']/i) ||
      new URL(normalizedUrl).hostname.replace(/^www\./, '');

    // Trích xuất đoạn văn, điểm nổi bật (<li>) và giá bán nếu có trên trang sản phẩm
    let bodySnippet = '';
    const pMatches = html.match(/<p[^>]*>([\s\S]*?)<\/p>/gi);
    if (pMatches) {
      const textSnippets = pMatches
        .map((p) => decodeHtmlEntities(p.replace(/<[^>]+>/g, '').trim()))
        .filter((t) => t.length > 45 && !/^cookie|javascript|đăng nhập/i.test(t))
        .slice(0, 3);
      bodySnippet = textSnippets.join('\n\n');
    }

    const liMatches = html.match(/<li[^>]*>([\s\S]*?)<\/li>/gi) ?? [];
    const highlights = Array.from(
      new Set(
        liMatches
          .map((li) => decodeHtmlEntities(li.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))
          .filter((t) => t.length >= 12 && t.length <= 140 && !/trang chủ|liên hệ|chính sách|giỏ hàng/i.test(t))
      )
    ).slice(0, 6);

    const priceMeta =
      extractTagContent(html, /<meta\s+property=["'](?:product:price:amount|og:price:amount)["']\s+content=["']([^"']+)["']/i) ||
      null;
    const bodyTextForPrice = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ');
    const vndMatch = bodyTextForPrice.match(/\b(\d{1,3}(?:[.,]\d{3})+|\d{4,8})\s*(?:đ|vnđ|vnd)\b/i);
    const detectedPrice = priceMeta
      ? `${priceMeta}đ`
      : vndMatch
        ? `${vndMatch[1]}đ`
        : null;

    const imgCandidates = new Set<string>();
    if (resolvedImage) imgCandidates.add(resolvedImage);
    const imgTags = html.match(/<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi) ?? [];
    for (const tag of imgTags) {
      const m = tag.match(/src=["']([^"']+)["']/i);
      if (m?.[1] && !/logo|icon|avatar|sprite|svg|1x1/i.test(m[1])) {
        const abs = resolveUrl(normalizedUrl, m[1]);
        if (/^https?:\/\//i.test(abs)) {
          imgCandidates.add(abs);
          if (imgCandidates.size >= 6) break;
        }
      }
    }
    const mediaUrls = Array.from(imgCandidates);

    const suggestedCaption = [
      finalDescription || bodySnippet || finalTitle,
      detectedPrice ? `Giá tham khảo: ${detectedPrice}` : '',
      highlights.length > 0 ? highlights.slice(0, 3).map((h) => `• ${h}`).join('\n') : '',
      `\nNguồn tham khảo: ${normalizedUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    return NextResponse.json({
      ok: true,
      data: {
        sourceUrl: normalizedUrl,
        siteName,
        title: finalTitle,
        description: finalDescription || bodySnippet,
        detectedPrice,
        highlights,
        suggestedCaption,
        mediaUrls,
        ogImage: resolvedImage,
        httpStatus: responseStatus,
        extractedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'INGEST_ERROR',
          message: (err as Error).message || 'Lỗi khi trích xuất nội dung từ liên kết web.',
        },
      },
      { status: 500 }
    );
  }
}
