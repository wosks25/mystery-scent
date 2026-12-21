import { listen } from "@colyseus/tools";
import app from "./app.config";

// PORT 환경변수(Colyseus Cloud 가 지정) 또는 2567
listen(app, Number(process.env.PORT ?? 2567));
