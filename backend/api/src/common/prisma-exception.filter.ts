import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { type FastifyReply, type FastifyRequest } from "fastify";

import { ApiErrorException } from "./api-error.exception.js";
import { COMMON_ERROR_CODES } from "./common-error-codes.js";

@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception:
      Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): void {
    const response = host.switchToHttp().getResponse<FastifyReply>();
    this.logDiagnostic(exception, host);
    const mapped = mapPrismaError(exception);
    response.status(mapped.getStatus()).send(mapped.getResponse());
  }

  private logDiagnostic(
    exception:
      Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): void {
    const request = host.switchToHttp().getRequest<FastifyRequest>();
    const requestDetails = {
      event: "prisma_request_failed",
      requestId: request.id,
      method: request.method,
      route: request.routeOptions?.url,
    };

    if (exception instanceof Prisma.PrismaClientValidationError) {
      this.logger.error(
        JSON.stringify({
          ...requestDetails,
          prismaCode: "VALIDATION_ERROR",
        }),
      );
      return;
    }

    const meta = exception.meta ?? {};
    this.logger.error(
      JSON.stringify({
        ...requestDetails,
        prismaCode: exception.code,
        databaseCode: safeString(meta.code),
        model: safeIdentifier(meta.modelName),
        target: safeTarget(meta.target),
        databaseMessage: safeDatabaseMessage(meta),
      }),
    );
  }
}

function safeString(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9_]+$/.test(value)
    ? value
    : undefined;
}

function safeIdentifier(value: unknown): string | undefined {
  return typeof value === "string" &&
    /^[A-Za-z_][A-Za-z0-9_$]{0,79}$/.test(value)
    ? value
    : undefined;
}

function safeTarget(value: unknown): string | string[] | undefined {
  if (typeof value === "string") return safeIdentifier(value);
  if (
    Array.isArray(value) &&
    value.every((entry): entry is string => safeIdentifier(entry) !== undefined)
  ) {
    return value;
  }
  return undefined;
}

function safeDatabaseMessage(meta: Record<string, unknown>): string | undefined {
  if (typeof meta.message !== "string") return undefined;

  const databaseCode = safeString(meta.code);
  const missingObject = meta.message.match(
    /^(column|relation)\s+"?([A-Za-z_][A-Za-z0-9_$.]*)"?\s+does not exist$/i,
  );
  if (missingObject && (databaseCode === "42703" || databaseCode === "42P01")) {
    return `${missingObject[1]} ${missingObject[2]} does not exist`;
  }

  if (/\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE)\b/i.test(meta.message)) {
    return undefined;
  }

  return meta.message
    .replace(/'(?:''|[^'])*'/g, "'[redacted]'")
    .replace(/"(?:\\.|[^"])*"/g, '"[redacted]"')
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Z]{2,}\b/gi, "[redacted-email]")
    .replace(/\b\d{7,}\b/g, "[redacted-number]")
    .replace(
      /\b(password|token|secret)\s*[:=]\s*[^\s,;]+/gi,
      "$1=[redacted]",
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

function mapPrismaError(
  exception:
    Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
): ApiErrorException {
  if (exception instanceof Prisma.PrismaClientValidationError) {
    return new ApiErrorException(
      HttpStatus.BAD_REQUEST,
      COMMON_ERROR_CODES.invalidDatabaseInput,
      "Request contains invalid database input.",
    );
  }

  switch (exception.code) {
    case "P2002":
      return new ApiErrorException(
        HttpStatus.CONFLICT,
        COMMON_ERROR_CODES.resourceAlreadyExists,
        "Resource already exists.",
      );
    case "P2025":
      return new ApiErrorException(
        HttpStatus.NOT_FOUND,
        COMMON_ERROR_CODES.resourceNotFound,
        "Resource was not found.",
      );
    case "P2003":
    case "P2023":
      return new ApiErrorException(
        HttpStatus.BAD_REQUEST,
        COMMON_ERROR_CODES.invalidDatabaseInput,
        "Request contains invalid database input.",
      );
    default:
      return new ApiErrorException(
        HttpStatus.BAD_REQUEST,
        COMMON_ERROR_CODES.databaseRequestFailed,
        "Database request failed.",
      );
  }
}
