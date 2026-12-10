import { client } from "@core/api";
import { unwrap } from "@core/api/error";
import { components, paths } from "@core/api/generated/schema";

export type NoticeDto = components["schemas"]["NoticeResponseDto"];

export type NoticesQuery = NonNullable<
  paths["/v1/notices"]["get"]["parameters"]["query"]
>;

type NoticesPage =
  paths["/v1/notices"]["get"]["responses"]["200"]["content"]["application/json"];

export class NoticesService {
  /** The notice wall the caller can see, pinned first, then newest. */
  static async list(query: NoticesQuery = {}): Promise<NoticesPage> {
    return unwrap<NoticesPage>(
      client.GET("/v1/notices", { params: { query } }),
    );
  }
}
