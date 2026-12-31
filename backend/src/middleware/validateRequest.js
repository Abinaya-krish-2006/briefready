import { config } from '../config/env.js';
import { AppError } from './security.js';

const MIN_REQUEST_LENGTH = 3;

function validateTextField(value, fieldLabel, maxLength = config.maxInputLength) {
  if (typeof value !== 'string') {
    throw new AppError(`${fieldLabel} must be plain text.`, {
      status: 400,
      code: 'INVALID_INPUT',
      retryable: false,
    });
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new AppError(`Please enter ${fieldLabel.toLowerCase()} before submitting.`, {
      status: 400,
      code: 'EMPTY_INPUT',
      retryable: false,
    });
  }

  if (trimmed.length < MIN_REQUEST_LENGTH) {
    throw new AppError(
      `${fieldLabel} is too short. Please provide at least ${MIN_REQUEST_LENGTH} characters.`,
      { status: 400, code: 'INPUT_TOO_SHORT', retryable: false }
    );
  }

  if (value.length > maxLength) {
    throw new AppError(
      `${fieldLabel} exceeds the ${maxLength.toLocaleString()} character limit. Please shorten it and try again.`,
      { status: 400, code: 'INPUT_TOO_LONG', retryable: false }
    );
  }

  return value;
}

export function validateAnalyzeRequest(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new AppError('Request body must be a valid JSON object.', {
        status: 400,
        code: 'INVALID_BODY',
        retryable: false,
      });
    }

    const clientMessage = validateTextField(
      req.body.clientMessage,
      'a client request',
      config.maxInputLength
    );

    let outputLanguage = 'English';
    if (typeof req.body.outputLanguage === 'string' && req.body.outputLanguage.trim()) {
      outputLanguage = req.body.outputLanguage.trim().slice(0, 60);
    }

    req.validatedBody = {
      // Preserve exact original string (without trimming internal/surrounding spaces) for faithful quote indices
      clientMessage,
      outputLanguage,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function validateReplyRequest(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new AppError('Request body must be a valid JSON object.', {
        status: 400,
        code: 'INVALID_BODY',
        retryable: false,
      });
    }

    const originalRequest = validateTextField(
      req.body.originalRequest,
      'the original client request',
      config.maxInputLength
    );

    const clientReply = validateTextField(
      req.body.clientReply,
      'a client reply',
      config.maxInputLength
    );

    if (!req.body.currentBrief || typeof req.body.currentBrief !== 'object' || Array.isArray(req.body.currentBrief)) {
      throw new AppError('Current project brief is required to compare the client reply.', {
        status: 400,
        code: 'INVALID_BRIEF',
        retryable: false,
      });
    }

    const currentRequirements = Array.isArray(req.body.currentRequirements)
      ? req.body.currentRequirements.slice(0, 60)
      : [];

    req.validatedBody = {
      originalRequest,
      clientReply,
      currentBrief: req.body.currentBrief,
      currentRequirements,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function validateScopeRequest(req, _res, next) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new AppError('Request body must be a valid JSON object.', {
        status: 400,
        code: 'INVALID_BODY',
        retryable: false,
      });
    }

    if (
      !req.body.baselineBrief ||
      typeof req.body.baselineBrief !== 'object' ||
      Array.isArray(req.body.baselineBrief)
    ) {
      throw new AppError(
        'An approved baseline project brief is required before checking for scope creep.',
        { status: 400, code: 'MISSING_BASELINE', retryable: false }
      );
    }

    const newRequest = validateTextField(
      req.body.newRequest,
      'a new client request or change request',
      config.maxInputLength
    );

    const baselineRequirements = Array.isArray(req.body.baselineRequirements)
      ? req.body.baselineRequirements.slice(0, 60)
      : [];

    req.validatedBody = {
      baselineBrief: req.body.baselineBrief,
      baselineRequirements,
      newRequest,
    };

    next();
  } catch (err) {
    next(err);
  }
}
