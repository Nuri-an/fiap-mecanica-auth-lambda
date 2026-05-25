import AWSXRay from 'aws-xray-sdk-core';

interface AwsV3Client {
  middlewareStack: {
    remove: (...args: unknown[]) => void;
    use: (...args: unknown[]) => void;
  };
  config: unknown;
}

export function getTraceId(): string | undefined {
  const segment = AWSXRay.getSegment();
  if (!segment) return undefined;
  if ('trace_id' in segment) {
    return segment.trace_id;
  }
  return undefined;
}

export function captureAwsSdkClient<T extends AwsV3Client>(client: T): T {
  return AWSXRay.captureAWSv3Client(client);
}

export async function withXraySubsegment<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const segment = AWSXRay.getSegment();
  if (!segment) {
    return fn();
  }

  const subsegment = segment.addNewSubsegment(name);

  try {
    return await fn();
  } catch (err) {
    if (err instanceof Error) {
      subsegment.addError(err);
    } else {
      subsegment.addError(new Error('Unknown error'));
    }
    throw err;
  } finally {
    subsegment.close();
  }
}
