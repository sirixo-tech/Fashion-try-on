import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import type { ActivityQuery, ActivityStatus } from "@selfx/shared";

export class ActivityScopeQueryDto {
  @IsOptional() @IsUUID() storeId?: string;
}
export class ActivityQueryDto
  extends ActivityScopeQueryDto
  implements ActivityQuery
{
  @IsOptional() @IsString() @MaxLength(160) search?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @IsString() @MaxLength(160) action?: string;
  @IsOptional() @IsString() @MaxLength(160) actor?: string;
  @IsOptional() @IsString() @MaxLength(160) effectiveUser?: string;
  @IsOptional()
  @IsIn(["SUCCESS", "FAILURE", "DENIED", "RECORDED"])
  status?: ActivityStatus;
  @IsOptional() @IsString() @MaxLength(40) source?: string;
  @IsOptional() @IsISO8601({ strict: true }) from?: string;
  @IsOptional() @IsISO8601({ strict: true }) to?: string;
  @IsOptional() @IsIn(["newest", "oldest"]) sort: "newest" | "oldest" =
    "newest";
  @IsOptional() @Type(() => Number) @IsIn([25, 50, 100]) pageSize = 25;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page?: number;
  @IsOptional() @IsString() @MaxLength(2048) cursor?: string;
}
export class ActivityStoresQueryDto {
  @IsOptional() @IsString() @MaxLength(160) search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page = 1;
}
