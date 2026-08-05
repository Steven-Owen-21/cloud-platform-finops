import pinoHttp from 'pino-http';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logger.mjs';

/**
 * Request logging middleware using pino-http.
 * Attaches a unique requestId to each incoming request and logs
 * request/response details in structured JSON format.
 */
const requestLogger = pinoHttp({
  logger,
  genReqId: (req) => {
    const existingId = req.headers['x-request-id'];
    const requestId = existingId || uuidv4();
    return requestId;
  },
  customProps: (req) => ({
    requestId: req.id
  }),
  serializers: {
    req: (req) => ({
      method: req.method,
      url: req.url,
      requestId: req.id
    }),
    res: (res) => ({
      statusCode: res.statusCode
    })
  }
});

export default requestLogger;
