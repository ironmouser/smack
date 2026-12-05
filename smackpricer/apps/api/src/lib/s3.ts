import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const region = process.env.AWS_REGION ?? 'us-east-1';

const s3Client = new S3Client({
  region,
  credentials:
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined,
});

export async function uploadImageToS3(params: {
  key: string;
  bytes: Buffer;
  contentType: string;
}): Promise<string> {
  const bucket = process.env.AWS_S3_BUCKET ?? '';
  if (!bucket) {
    throw new Error('Missing AWS_S3_BUCKET');
  }

  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.bytes,
      ContentType: params.contentType,
    }),
  );

  const publicBase = process.env.AWS_S3_PUBLIC_BASE_URL;
  if (publicBase) {
    return `${publicBase.replace(/\/$/, '')}/${params.key}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${params.key}`;
}
