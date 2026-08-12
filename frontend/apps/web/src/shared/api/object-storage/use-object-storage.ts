import { createAwsS3Uploader } from "@ooiai/stackloom-object-storage"

export type {
  AwsS3Token,
  UploadFileOptions,
} from "@ooiai/stackloom-object-storage"
export { createAwsS3Uploader }

export const useAwsS3 = () => createAwsS3Uploader()
