import {
  blobToDataURL,
  getBase64FromUrl,
  getBlobFromUrl,
  prepareImageForMidjourneyUpload,
} from './imageUtils';
import { uploadAssetDataUrl } from '../../api/assets';

type UploadResponse = {
  code?: number;
  result?: unknown;
  description?: string;
  message?: string;
  data?: any;
  url?: string;
  success?: boolean;
};

type ImageBedService = {
  name: string;
  url: string;
  fieldName: string;
  parseResponse: (data: any) => string | null;
  skip?: boolean;
};

export const uploadMidjourneyImages = async (
  base64Array: string[],
  baseUrl: string,
  apiKey: string,
): Promise<string[]> => {
  try {
    console.log(`Midjourney: 准备上传 ${base64Array.length} 张图片，先进行压缩/缩放处理...`);
    const processedImages = await Promise.all(
      base64Array.map(async (imageUrl, index) => {
        if (imageUrl.startsWith('data:')) {
          try {
            const processed = await prepareImageForMidjourneyUpload(imageUrl, 2048, 8);
            console.log(`Midjourney: 图片[${index}]处理完成`);
            return processed;
          } catch (error) {
            console.error(`Midjourney: 图片[${index}]处理失败，使用原图`, error);
            return imageUrl;
          }
        } else {
          try {
            const blob = await getBlobFromUrl(imageUrl);
            const dataUrl = await blobToDataURL(blob);
            const processed = await prepareImageForMidjourneyUpload(dataUrl, 2048, 8);
            console.log(`Midjourney: 图片[${index}]从URL处理完成`);
            return processed;
          } catch (error) {
            console.error(`Midjourney: 图片[${index}]从URL处理失败`, error);
            throw error;
          }
        }
      }),
    );

    const cleanedBase64Array = processedImages.map((base64, index) => {
      let cleaned = base64;
      if (typeof cleaned !== 'string') {
        throw new Error(`base64[${index}]不是字符串类型`);
      }

      if (cleaned.includes(',')) {
        cleaned = cleaned.split(',')[1];
      } else if (cleaned.startsWith('data:')) {
        cleaned = cleaned.replace(/^data:[^;]*;base64,?/i, '');
      }

      const beforeClean = cleaned.length;
      cleaned = cleaned.replace(/[^A-Za-z0-9+/=]/g, '');
      const afterClean = cleaned.length;
      if (beforeClean !== afterClean) {
        console.log(`Midjourney: base64[${index}]清理了 ${beforeClean - afterClean} 个非法字符`);
      }

      if (!cleaned || cleaned.length < 100) {
        throw new Error(`base64[${index}]无效或太短，长度: ${cleaned?.length || 0}`);
      }

      const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;
      if (!base64Regex.test(cleaned)) {
        console.error(
          `Midjourney: base64[${index}]格式验证失败，长度: ${cleaned.length}, 前50字符: ${cleaned.substring(0, 50)}`,
        );
        throw new Error(`invalid_base64_format: base64[${index}]格式无效`);
      }

      const padding = cleaned.length % 4;
      if (padding !== 0) {
        cleaned = cleaned.replace(/=+$/, '');
        cleaned += '='.repeat(4 - padding);

        if (!base64Regex.test(cleaned)) {
          console.error(`Midjourney: base64[${index}]填充后验证失败，长度: ${cleaned.length}`);
          throw new Error(`invalid_base64_format: base64[${index}]填充后格式无效`);
        }
      }

      try {
        const testDecode = atob(cleaned);
        if (!testDecode || testDecode.length === 0) {
          throw new Error('base64解码结果为空');
        }
        console.log(`Midjourney: base64[${index}]解码测试通过，解码后长度: ${testDecode.length}`);
      } catch (decodeError) {
        console.error(`Midjourney: base64[${index}]解码测试失败:`, decodeError);
        throw new Error(`invalid_base64_format: base64[${index}]无法解码`);
      }

      const dataUrl = `data:image/jpeg;base64,${cleaned}`;
      console.log(
        `Midjourney: base64[${index}]清理完成，长度: ${cleaned.length}, 前20字符: ${cleaned.substring(0, 20)}`,
      );
      return dataUrl;
    });

    const uploadEndpoint = `${baseUrl}/mj/submit/upload-discord-images`;

    console.log(
      'Midjourney: 上传图片，base64数组长度:',
      cleanedBase64Array.length,
      '第一个data URL长度:',
      cleanedBase64Array[0]?.length,
      '前50字符:',
      cleanedBase64Array[0]?.substring(0, 50),
    );

    cleanedBase64Array.forEach((dataUrl, idx) => {
      if (!dataUrl || typeof dataUrl !== 'string') {
        throw new Error(`base64[${idx}]无效或不是字符串`);
      }
      if (!dataUrl.startsWith('data:image/')) {
        throw new Error(`base64[${idx}]不是有效的data URL格式`);
      }
      let base64Part = '';
      if (dataUrl.includes(',')) {
        base64Part = dataUrl.split(',')[1];
      } else {
        throw new Error(`base64[${idx}]data URL格式不正确，缺少逗号`);
      }

      if (!base64Part || base64Part.length < 100) {
        throw new Error(`base64[${idx}]无效或太短`);
      }
      const base64Regex = /^[A-Za-z0-9+/]+={0,2}$/;
      if (!base64Regex.test(base64Part)) {
        console.error(`Midjourney: base64[${idx}]最终验证失败，包含非法字符`);
        throw new Error(`base64[${idx}]格式无效`);
      }
      if (base64Part.length % 4 !== 0) {
        throw new Error(`base64[${idx}]长度不是4的倍数: ${base64Part.length}`);
      }
      try {
        atob(base64Part);
      } catch (e) {
        throw new Error(`base64[${idx}]无法解码: ${e.message}`);
      }
    });

    const requestBody = {
      base64Array: cleanedBase64Array,
    };

    const jsonString = JSON.stringify(requestBody);
    console.log(
      'Midjourney: 请求体JSON长度:',
      jsonString.length,
      'base64数组长度:',
      cleanedBase64Array.length,
    );

    const uploadResp = await fetch(uploadEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: jsonString,
    });

    if (!uploadResp.ok) {
      let errorText = '';
      try {
        errorText = await uploadResp.text();
        try {
          const errorJson = JSON.parse(errorText);
          throw new Error(
            `上传失败: ${uploadResp.status} - ${errorJson.description || errorJson.message || errorText}`,
          );
        } catch {
          throw new Error(`上传失败: ${uploadResp.status} - ${errorText}`);
        }
      } catch (error) {
        throw new Error(`上传失败: ${uploadResp.status} - ${error.message || errorText}`);
      }
    }

    const uploadData = (await uploadResp.json()) as UploadResponse;
    console.log('Midjourney: 上传响应:', uploadData);

    if (uploadData.code === 1 && uploadData.result && Array.isArray(uploadData.result)) {
      console.log('Midjourney: 图片上传成功，获取URLs:', uploadData.result);
      return uploadData.result as string[];
    }

    const errorMsg = uploadData.description || uploadData.message || '上传失败：响应格式错误';
    console.error('Midjourney: 上传失败，响应:', uploadData);
    throw new Error(errorMsg);
  } catch (error) {
    console.error('Midjourney: 图片上传失败:', error);
    throw error;
  }
};

export const uploadImageToGetHttpUrl = async (
  imageUrl: string,
  baseUrl: string,
  apiKey: string,
): Promise<string | null> => {
  try {
    void baseUrl;
    void apiKey;
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }

    if (imageUrl.startsWith('blob:')) {
      const base64Data = await getBase64FromUrl(imageUrl);
      imageUrl = `data:image/png;base64,${base64Data}`;
    }

    if (imageUrl.startsWith('data:')) {
      let base64Data = imageUrl;
      if (base64Data.includes(',')) {
        base64Data = base64Data.split(',')[1];
      } else {
        base64Data = base64Data.replace(/^data:[^;]*;base64,?/i, '');
      }
      base64Data = base64Data.replace(/[^A-Za-z0-9+/=]/g, '');

      if (!base64Data || base64Data.length < 100) {
        console.error('拓展图片: base64数据无效或太短，长度:', base64Data?.length);
        return null;
      }

      const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
      if (!base64Regex.test(base64Data)) {
        console.error('拓展图片: base64数据格式验证失败，包含非法字符');
        base64Data = base64Data.replace(/[^A-Za-z0-9+/=]/g, '');
        if (!base64Regex.test(base64Data)) {
          console.error('拓展图片: 清理后仍无效，放弃上传');
          return null;
        }
      }

      const padding = base64Data.length % 4;
      if (padding !== 0) {
        console.warn('拓展图片: base64长度不是4的倍数，添加填充:', padding);
        base64Data += '='.repeat(4 - padding);
      }

      if (!base64Regex.test(base64Data)) {
        console.error('拓展图片: 最终验证失败');
        return null;
      }

      console.log(
        '拓展图片: 提取的base64数据长度:',
        base64Data.length,
        '前50字符:',
        base64Data.substring(0, 50),
        '后10字符:',
        base64Data.substring(base64Data.length - 10),
        '格式验证通过:',
        base64Regex.test(base64Data),
      );

      try {
        const httpUrl = await uploadAssetDataUrl(`data:image/png;base64,${base64Data}`);
        if (httpUrl) {
          console.log('拓展图片: 上传成功，获得HTTP URL:', httpUrl);
          return httpUrl;
        }
      } catch (e) {
        console.error('拓展图片: 统一资源上传失败', e);
      }

      const mimeMatch = imageUrl.match(/data:([^;]+);base64/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';

      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });

      const imageBedServices: ImageBedService[] = [
        {
          name: 'sm.ms',
          url: 'https://sm.ms/api/v2/upload',
          fieldName: 'smfile',
          parseResponse: (data) => (data.success && data.data?.url ? data.data.url : null),
        },
      ];

      for (const service of imageBedServices) {
        if (service.skip) continue;

        try {
          const formData = new FormData();
          formData.append(service.fieldName, blob, 'image.png');

          const resp = await fetch(service.url, {
            method: 'POST',
            body: formData,
          });

          if (resp.ok) {
            const data = await resp.json();
            const httpUrl = service.parseResponse(data);
            if (httpUrl && (httpUrl.startsWith('http://') || httpUrl.startsWith('https://'))) {
              console.log(`拓展图片: 使用${service.name}图床上传成功，获取HTTP URL:`, httpUrl);
              return httpUrl;
            }
          }
        } catch (e) {
          console.warn(`拓展图片: ${service.name}图床上传失败:`, e);
          continue;
        }
      }

      console.warn('拓展图片: 所有上传方式都失败，无法获取HTTP URL');
      return null;
    }

    return imageUrl;
  } catch (error) {
    console.error('拓展图片: 上传图片失败:', error);
    return null;
  }
};
