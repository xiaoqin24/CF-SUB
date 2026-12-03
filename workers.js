// 部署完成后在网址后面加上这个，获取自建节点和机场聚合节点，/?token=auto或/auto或

let mytoken = 'auto';
let guestToken = ''; 
let BotToken = ''; 
let ChatID = ''; 
let TG = 0; 
let FileName = 'CF-Workers-SUB';
let SUBUpdateTime = 24; 
let total = 8.88;//TB
let timestamp = 4102329600000;//2099-12-31

// ==============================================================
// 鉴权配置 (优先读取环境变量)
// ==============================================================
let USERS = 'admin'; // 默认用户名
let PASSWORD = '';   // 默认密码，留空则不开启验证
// ==============================================================

//节点链接 + 订阅链接
let MainData = `
https://ling.xxt.dpdns.org/sub?uuid=b96a089c-7763-45f5-836e-0e36fcd7ec45&encryption=none&security=tls&sni=free.frost.cloudns.be&allowInsecure=1&type=ws&host=free.frost.cloudns.be
`;

let urls = [];
let subConverter = "SUBAPI.cmliussss.net"; 
let subConfig = "https://raw.githubusercontent.com/cmliu/ACL4SSR/main/Clash/config/ACL4SSR_Online_MultiCountry.ini"; 
let subProtocol = 'https';

export default {
	async fetch(request, env) {
		const userAgentHeader = request.headers.get('User-Agent');
		const userAgent = userAgentHeader ? userAgentHeader.toLowerCase() : "null";
		const url = new URL(request.url);
		const token = url.searchParams.get('token');
		
		// 环境变量注入
		mytoken = env.TOKEN || mytoken;
		BotToken = env.TGTOKEN || BotToken;
		ChatID = env.TGID || ChatID;
		TG = env.TG || TG;
		subConverter = env.SUBAPI || subConverter;
		subConfig = env.SUBCONFIG || subConfig;
		FileName = env.SUBNAME || FileName;
		
		// 获取用户名和密码环境变量
		USERS = env.USER || USERS;
		PASSWORD = env.PASSWORD || PASSWORD;

		if (subConverter.includes("http://")) {
			subConverter = subConverter.split("//")[1];
			subProtocol = 'http';
		} else {
			subConverter = subConverter.split("//")[1] || subConverter;
		}

		const currentDate = new Date();
		currentDate.setHours(0, 0, 0, 0);
		const timeTemp = Math.ceil(currentDate.getTime() / 1000);
		const fakeToken = await MD5MD5(`${mytoken}${timeTemp}`);
		guestToken = env.GUESTTOKEN || env.GUEST || guestToken;
		if (!guestToken) guestToken = await MD5MD5(mytoken);
		const 访客订阅 = guestToken;

		let UD = Math.floor(((timestamp - Date.now()) / timestamp * total * 1099511627776) / 2);
		total = total * 1099511627776;
		let expire = Math.floor(timestamp / 1000);
		SUBUpdateTime = env.SUBUPTIME || SUBUpdateTime;

		// 核心逻辑入口
		if (!([mytoken, fakeToken, 访客订阅].includes(token) || url.pathname == ("/" + mytoken) || url.pathname.includes("/" + mytoken + "?"))) {
			// 异常访问处理
			if (TG == 1 && url.pathname !== "/" && url.pathname !== "/favicon.ico") await sendMessage(`#异常访问 ${FileName}`, request.headers.get('CF-Connecting-IP'), `UA: ${userAgent}</tg-spoiler>\n域名: ${url.hostname}\n<tg-spoiler>入口: ${url.pathname + url.search}</tg-spoiler>`);
			if (env.URL302) return Response.redirect(env.URL302, 302);
			else if (env.URL) return await proxyURL(env.URL, url);
			else return new Response(await nginx(), {
				status: 200,
				headers: {
					'Content-Type': 'text/html; charset=UTF-8',
				},
			});
		} else {
			// KV 逻辑 / 管理面板逻辑
			if (env.KV) {
				await 迁移地址列表(env, 'LINK.txt');
				
				// 判定是否为浏览器访问且不是纯订阅请求
				if (userAgent.includes('mozilla') && !url.search) {
					// ==========================================
					// 网页登录鉴权逻辑
					// ==========================================
					if (PASSWORD) {
						// 1. 计算当前的 Session Token (简单的验证机制: 用户名+密码的MD5)
						// 这样如果用户修改了密码，所有旧 Cookie 会立即失效
						const sessionToken = await MD5MD5(`${USERS}${PASSWORD}`);
						const cookieHeader = request.headers.get('Cookie');
						const isLoggedIn = cookieHeader && cookieHeader.includes(`AuthSession=${sessionToken}`);

						// 2. 处理登录 POST 请求
						if (request.method === 'POST') {
							const contentType = request.headers.get('content-type') || '';
							// 如果是表单提交 (application/x-www-form-urlencoded)
							if (contentType.includes('form-urlencoded')) {
								const formData = await request.formData();
								const inputUser = formData.get('u');
								const inputPass = formData.get('p');
								
								if (inputUser === USERS && inputPass === PASSWORD) {
									return new Response(null, {
										status: 302,
										headers: {
											'Set-Cookie': `AuthSession=${sessionToken}; Path=/; Max-Age=86400; HttpOnly; SameSite=Strict`,
											'Location': request.url // 刷新页面
										}
									});
								} else {
									return new Response(loginPage(FileName, "用户名或密码错误"), { 
										headers: { "Content-Type": "text/html;charset=utf-8" } 
									});
								}
							}
						}

						// 3. 如果未登录，返回登录页面
						if (!isLoggedIn) {
							return new Response(loginPage(FileName), { 
								headers: { "Content-Type": "text/html;charset=utf-8" } 
							});
						}
					}
					// ==========================================
					// 鉴权结束，进入管理面板
					// ==========================================

					await sendMessage(`#编辑订阅 ${FileName}`, request.headers.get('CF-Connecting-IP'), `UA: ${userAgentHeader}</tg-spoiler>\n域名: ${url.hostname}\n<tg-spoiler>入口: ${url.pathname + url.search}</tg-spoiler>`);
					return await KV(request, env, 'LINK.txt', 访客订阅, mytoken, FileName, subProtocol, subConverter, subConfig, guestToken);
				} else {
					MainData = await env.KV.get('LINK.txt') || MainData;
				}
			} else {
				MainData = env.LINK || MainData;
				if (env.LINKSUB) urls = await ADD(env.LINKSUB);
			}

			// 下面是订阅处理逻辑
			let 重新汇总所有链接 = await ADD(MainData + '\n' + urls.join('\n'));
			let 自建节点 = "";
			let 订阅链接 = "";
			for (let x of 重新汇总所有链接) {
				if (x.toLowerCase().startsWith('http')) {
					订阅链接 += x + '\n';
				} else {
					自建节点 += x + '\n';
				}
			}
			MainData = 自建节点;
			urls = await ADD(订阅链接);
			await sendMessage(`#获取订阅 ${FileName}`, request.headers.get('CF-Connecting-IP'), `UA: ${userAgentHeader}</tg-spoiler>\n域名: ${url.hostname}\n<tg-spoiler>入口: ${url.pathname + url.search}</tg-spoiler>`);
			const isSubConverterRequest = request.headers.get('subconverter-request') || request.headers.get('subconverter-version') || userAgent.includes('subconverter');
			let 订阅格式 = 'base64';
			if (!(userAgent.includes('null') || isSubConverterRequest || userAgent.includes('nekobox') || userAgent.includes(('CF-Workers-SUB').toLowerCase()))) {
				if (userAgent.includes('sing-box') || userAgent.includes('singbox') || url.searchParams.has('sb') || url.searchParams.has('singbox')) {
					订阅格式 = 'singbox';
				} else if (userAgent.includes('surge') || url.searchParams.has('surge')) {
					订阅格式 = 'surge';
				} else if (userAgent.includes('quantumult') || url.searchParams.has('quanx')) {
					订阅格式 = 'quanx';
				} else if (userAgent.includes('loon') || url.searchParams.has('loon')) {
					订阅格式 = 'loon';
				} else if (userAgent.includes('clash') || userAgent.includes('meta') || userAgent.includes('mihomo') || url.searchParams.has('clash')) {
					订阅格式 = 'clash';
				}
			}

			let subConverterUrl;
			let 订阅转换URL = `${url.origin}/${await MD5MD5(fakeToken)}?token=${fakeToken}`;
			let req_data = MainData;

			let 追加UA = 'v2rayn';
			if (url.searchParams.has('b64') || url.searchParams.has('base64')) 订阅格式 = 'base64';
			else if (url.searchParams.has('clash')) 追加UA = 'clash';
			else if (url.searchParams.has('singbox')) 追加UA = 'singbox';
			else if (url.searchParams.has('surge')) 追加UA = 'surge';
			else if (url.searchParams.has('quanx')) 追加UA = 'Quantumult%20X';
			else if (url.searchParams.has('loon')) 追加UA = 'Loon';

			const 订阅链接数组 = [...new Set(urls)].filter(item => item?.trim?.()); // 去重
			if (订阅链接数组.length > 0) {
				const 请求订阅响应内容 = await getSUB(订阅链接数组, request, 追加UA, userAgentHeader);
				console.log(请求订阅响应内容);
				req_data += 请求订阅响应内容[0].join('\n');
				订阅转换URL += "|" + 请求订阅响应内容[1];
				if (订阅格式 == 'base64' && !isSubConverterRequest && 请求订阅响应内容[1].includes('://')) {
					subConverterUrl = `${subProtocol}://${subConverter}/sub?target=mixed&url=${encodeURIComponent(请求订阅响应内容[1])}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false&new_name=true`;
					try {
						const subConverterResponse = await fetch(subConverterUrl, { headers: { 'User-Agent': 'v2rayN/CF-Workers-SUB  (https://github.com/cmliu/CF-Workers-SUB)' } });
						if (subConverterResponse.ok) {
							const subConverterContent = await subConverterResponse.text();
							req_data += '\n' + atob(subConverterContent);
						}
					} catch (error) {
						console.log('订阅转换请回base64失败，检查订阅转换后端是否正常运行');
					}
				}
			}

			if (env.WARP) 订阅转换URL += "|" + (await ADD(env.WARP)).join("|");
			//修复中文错误
			const utf8Encoder = new TextEncoder();
			const encodedData = utf8Encoder.encode(req_data);
			const utf8Decoder = new TextDecoder();
			const text = utf8Decoder.decode(encodedData);

			//去重
			const uniqueLines = new Set(text.split('\n'));
			const result = [...uniqueLines].join('\n');

			let base64Data;
			try {
				base64Data = btoa(result);
			} catch (e) {
				function encodeBase64(data) {
					const binary = new TextEncoder().encode(data);
					let base64 = '';
					const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

					for (let i = 0; i < binary.length; i += 3) {
						const byte1 = binary[i];
						const byte2 = binary[i + 1] || 0;
						const byte3 = binary[i + 2] || 0;

						base64 += chars[byte1 >> 2];
						base64 += chars[((byte1 & 3) << 4) | (byte2 >> 4)];
						base64 += chars[((byte2 & 15) << 2) | (byte3 >> 6)];
						base64 += chars[byte3 & 63];
					}

					const padding = 3 - (binary.length % 3 || 3);
					return base64.slice(0, base64.length - padding) + '=='.slice(0, padding);
				}
				base64Data = encodeBase64(result)
			}

			// 构建响应头对象
			const responseHeaders = {
				"content-type": "text/plain; charset=utf-8",
				"Profile-Update-Interval": `${SUBUpdateTime}`,
				"Profile-web-page-url": request.url.includes('?') ? request.url.split('?')[0] : request.url,
			};

			if (订阅格式 == 'base64' || token == fakeToken) {
				return new Response(base64Data, { headers: responseHeaders });
			} else if (订阅格式 == 'clash') {
				subConverterUrl = `${subProtocol}://${subConverter}/sub?target=clash&url=${encodeURIComponent(订阅转换URL)}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false&new_name=true&support_x25519mlkem768=true`;
			} else if (订阅格式 == 'singbox') {
				subConverterUrl = `${subProtocol}://${subConverter}/sub?target=singbox&url=${encodeURIComponent(订阅转换URL)}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false&new_name=true`;
			} else if (订阅格式 == 'surge') {
				subConverterUrl = `${subProtocol}://${subConverter}/sub?target=surge&ver=4&url=${encodeURIComponent(订阅转换URL)}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false&new_name=true`;
			} else if (订阅格式 == 'quanx') {
				subConverterUrl = `${subProtocol}://${subConverter}/sub?target=quanx&url=${encodeURIComponent(订阅转换URL)}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false&udp=true`;
			} else if (订阅格式 == 'loon') {
				subConverterUrl = `${subProtocol}://${subConverter}/sub?target=loon&url=${encodeURIComponent(订阅转换URL)}&insert=false&config=${encodeURIComponent(subConfig)}&emoji=true&list=false&tfo=false&scv=true&fdn=false&sort=false`;
			}
			
			try {
				const subConverterResponse = await fetch(subConverterUrl, { headers: { 'User-Agent': userAgentHeader } });
				if (!subConverterResponse.ok) return new Response(base64Data, { headers: responseHeaders });
				let subConverterContent = await subConverterResponse.text();
				if (订阅格式 == 'clash') subConverterContent = await clashFix(subConverterContent);
				if (!userAgent.includes('mozilla')) responseHeaders["Content-Disposition"] = `attachment; filename*=utf-8''${encodeURIComponent(FileName)}`;
				return new Response(subConverterContent, { headers: responseHeaders });
			} catch (error) {
				return new Response(base64Data, { headers: responseHeaders });
			}
		}
	}
};

// ==========================================
// 登录页面 HTML 生成函数
// ==========================================
function loginPage(title, errorMsg = "") {
    return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title} - 登录</title>
        <style>
            :root {
                --p: #3b82f6;
                --bg0: #0f172a;
                --bg1: #1e293b;
                --bg2: #334155;
                --fg: #f1f5f9;
                --fg2: #94a3b8;
                --bd: #475569;
            }
            body {
                margin: 0;
                font-family: system-ui, -apple-system, sans-serif;
                background: linear-gradient(135deg, var(--bg0), #1a1f2e);
                color: var(--fg);
                height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .login-box {
                background: var(--bg1);
                border: 1px solid var(--bd);
                border-radius: 12px;
                padding: 40px;
                width: 90%;
                max-width: 360px;
                box-shadow: 0 20px 40px rgba(0,0,0,0.3);
            }
            .title {
                text-align: center;
                font-size: 1.8em;
                margin-bottom: 30px;
                background: linear-gradient(135deg, var(--p), #10b981);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                font-weight: bold;
            }
            .input-group {
                margin-bottom: 20px;
            }
            input {
                width: 100%;
                padding: 12px;
                background: var(--bg2);
                border: 1px solid var(--bd);
                border-radius: 6px;
                color: var(--fg);
                font-size: 1em;
                box-sizing: border-box;
                transition: 0.3s;
                outline: none;
            }
            input:focus {
                border-color: var(--p);
                box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
            }
            button {
                width: 100%;
                padding: 12px;
                background: var(--p);
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 1em;
                font-weight: 600;
                cursor: pointer;
                transition: 0.3s;
            }
            button:hover {
                background: #2563eb;
            }
            .error {
                color: #ef4444;
                text-align: center;
                margin-bottom: 15px;
                font-size: 0.9em;
                background: rgba(239,68,68,0.1);
                padding: 8px;
                border-radius: 4px;
            }
        </style>
    </head>
    <body>
        <div class="login-box">
            <div class="title">🔐 身份验证</div>
            ${errorMsg ? `<div class="error">${errorMsg}</div>` : ''}
            <form method="POST">
                <div class="input-group">
                    <input type="text" name="u" placeholder="用户名" required autocomplete="username">
                </div>
                <div class="input-group">
                    <input type="password" name="p" placeholder="密码" required autocomplete="current-password">
                </div>
                <button type="submit">登 录</button>
            </form>
        </div>
    </body>
    </html>
    `;
}

// 辅助函数保持不变
async function ADD(envadd) {
	var addtext = envadd.replace(/[	"'|\r\n]+/g, '\n').replace(/\n+/g, '\n');
	if (addtext.charAt(0) == '\n') addtext = addtext.slice(1);
	if (addtext.charAt(addtext.length - 1) == '\n') addtext = addtext.slice(0, addtext.length - 1);
	const add = addtext.split('\n');
	return add;
}

async function nginx() {
	const text = `
	<!DOCTYPE html>
	<html lang="en">
	<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Welcome to nginx!</title>
	<style>
		/* 变量定义：默认亮色主题 */
		:root {
			--primary: #009639;
			--bg: #f8f9fa;
			--card-bg: #ffffff;
			--text-main: #2d3748;
			--text-sub: #718096;
			--border: #e2e8f0;
			--shadow: rgba(0, 0, 0, 0.05);
			--code-bg: #edf2f7;
		}

		/* 深色主题变量 */
		[data-theme="dark"] {
			--bg: #0f172a;
			--card-bg: #1e293b;
			--text-main: #f1f5f9;
			--text-sub: #94a3b8;
			--border: #334155;
			--shadow: rgba(0, 0, 0, 0.3);
			--code-bg: #0f172a;
		}

		body {
			font-family: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
			background-color: var(--bg);
			color: var(--text-main);
			margin: 0;
			min-height: 100vh;
			display: flex;
			align-items: center;
			justify-content: center;
			transition: background-color 0.5s ease, color 0.5s ease;
		}

		.container {
			background: var(--card-bg);
			width: 90%;
			max-width: 500px;
			padding: 40px;
			border-radius: 16px;
			box-shadow: 0 10px 25px var(--shadow);
			border: 1px solid var(--border);
			text-align: center;
			transition: all 0.5s ease;
			position: relative;
			overflow: hidden;
		}

		/* 顶部装饰条 */
		.container::before {
			content: '';
			position: absolute;
			top: 0;
			left: 0;
			width: 100%;
			height: 6px;
			background: linear-gradient(90deg, #009639, #10b981);
		}

		h1 { margin: 0 0 15px 0; font-size: 1.8rem; letter-spacing: -0.5px; }
		p { line-height: 1.7; color: var(--text-sub); margin-bottom: 25px; font-size: 0.95rem; }

		.logo {
			width: 70px;
			height: 70px;
			margin-bottom: 25px;
			fill: var(--primary);
			filter: drop-shadow(0 4px 6px rgba(0, 150, 57, 0.2));
		}

		.status-badge {
			display: inline-flex;
			align-items: center;
			padding: 6px 14px;
			background: rgba(0, 150, 57, 0.1);
			color: var(--primary);
			border-radius: 50px;
			font-size: 0.85rem;
			font-weight: 600;
			margin-bottom: 25px;
		}
		
		.dot {
			width: 8px;
			height: 8px;
			background: currentColor;
			border-radius: 50%;
			margin-right: 8px;
			box-shadow: 0 0 8px currentColor;
			animation: pulse 2s infinite;
		}

		@keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }

		a { color: var(--primary); text-decoration: none; font-weight: 500; transition: 0.2s; }
		a:hover { text-decoration: underline; opacity: 0.8; }

		.divider { height: 1px; background: var(--border); margin: 30px 0; width: 100%; }

		.footer { font-size: 0.8rem; color: var(--text-sub); }

		/* 右下角控制按钮 */
		.controls {
			position: fixed;
			bottom: 20px;
			right: 20px;
			display: flex;
			gap: 10px;
		}
		.btn-icon {
			background: var(--card-bg);
			border: 1px solid var(--border);
			color: var(--text-sub);
			width: 36px;
			height: 36px;
			border-radius: 50%;
			display: flex;
			align-items: center;
			justify-content: center;
			cursor: pointer;
			box-shadow: 0 2px 5px var(--shadow);
			font-size: 1.2rem;
			transition: 0.3s;
		}
		.btn-icon:hover { color: var(--primary); transform: translateY(-2px); }

	</style>
	</head>
	<body>
		<div class="container">
			<svg class="logo" viewBox="0 0 48 48">
				<path d="M24,4C12.95,4,4,12.95,4,24c0,11.04,8.95,20,20,20c11.04,0,20-8.96,20-20C44,12.95,35.04,4,24,4z M33.66,32.61 c-0.56,0.92-1.77,1.19-2.65,0.59l-13.84-9.4V32c0,1.1-0.9,2-2,2s-2-0.9-2-2V16c0-0.78,0.44-1.49,1.15-1.81 c0.7-0.33,1.55-0.2,2.11,0.34l13.67,9.33V16c0-1.1,0.9-2,2-2s2,0.9,2,2V32.61z"/>
			</svg>
			
			<div class="status-badge">
				<span class="dot"></span>
				<span id="status-text">System Operational</span>
			</div>

			<h1 id="title">Welcome to nginx!</h1>
			
			<p id="desc">If you see this page, the nginx web server is successfully installed and working. Further configuration is required.</p>
			
			<div class="divider"></div>
			
			<div class="footer">
				<p id="support">For online documentation and support please refer to <a href="http://nginx.org/">nginx.org</a>.</p>
				<p><em>Thank you for using nginx.</em></p>
			</div>
		</div>

		<div class="controls">
			<button class="btn-icon" onclick="toggleLang()" title="Switch Language">🌐</button>
			<button class="btn-icon" onclick="toggleTheme()" title="Switch Theme">🌓</button>
		</div>

		<script>
			// 文本配置
			const texts = {
				en: {
					status: "System Operational",
					title: "Welcome to nginx!",
					desc: "If you see this page, the nginx web server is successfully installed and working. Further configuration is required.",
					support: 'For online documentation and support please refer to <a href="http://nginx.org/">nginx.org</a>.<br>Commercial support is available at <a href="http://nginx.com/">nginx.com</a>.'
				},
				zh: {
					status: "系统正常运行中",
					title: "欢迎使用 nginx！",
					desc: "如果您看到此页面，说明 nginx web 服务器已安装成功并正常运行。需要进行进一步配置。",
					support: '如需在线文档和支持，请访问 <a href="http://nginx.org/">nginx.org</a>。<br>如需商业支持，请访问 <a href="http://nginx.com/">nginx.com</a>。'
				}
			};

			// 状态管理
			let currentLang = 'en';
			let currentTheme = 'light';

			// 1. 初始化语言
			function initLang() {
				const browserLang = navigator.language || navigator.userLanguage;
				if (browserLang.toLowerCase().startsWith('zh')) {
					currentLang = 'zh';
				} else {
					currentLang = 'en';
				}
				updateText();
			}

			// 2. 初始化主题 (系统优先 -> 时间判断 -> 默认)
			function initTheme() {
				// 检测系统偏好
				const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
				
				if (prefersDark) {
					setTheme('dark');
				} else {
					// 如果系统没设置，按时间判断 (晚上7点到早上7点为深色)
					const hour = new Date().getHours();
					if (hour >= 19 || hour < 7) {
						setTheme('dark');
					} else {
						setTheme('light');
					}
				}
				
				// 监听系统切换
				window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
					setTheme(event.matches ? 'dark' : 'light');
				});
			}

			function setTheme(theme) {
				currentTheme = theme;
				document.documentElement.setAttribute('data-theme', theme);
			}

			function updateText() {
				const t = texts[currentLang];
				document.getElementById('status-text').textContent = t.status;
				document.getElementById('title').textContent = t.title;
				document.getElementById('desc').textContent = t.desc;
				document.getElementById('support').innerHTML = t.support;
				document.documentElement.lang = currentLang;
			}

			function toggleLang() {
				currentLang = currentLang === 'en' ? 'zh' : 'en';
				updateText();
			}

			function toggleTheme() {
				const newTheme = currentTheme === 'light' ? 'dark' : 'light';
				setTheme(newTheme);
			}

			// 启动
			initLang();
			initTheme();
		<\/script>
	</body>
	</html>
	`
	return text;
}

async function sendMessage(type, ip, add_data = "") {
	if (BotToken !== '' && ChatID !== '') {
		let msg = "";
		const response = await fetch(`http://ip-api.com/json/${ip}?lang=zh-CN`);
		if (response.status == 200) {
			const ipInfo = await response.json();
			msg = `${type}\nIP: ${ip}\n国家: ${ipInfo.country}\n地区: ${ipInfo.regionName}\n<tg-spoiler>城市: ${ipInfo.city}\n区: ${ipInfo.district || 'N/A'}\n邮编: ${ipInfo.zip || 'N/A'}\n经度: ${ipInfo.lat}\n纬度: ${ipInfo.lon}\n组织: ${ipInfo.org}\nASN: ${ipInfo.as}\nDNS: ${ipInfo.reverse}\n${add_data}`;
		} else {
			msg = `${type}\nIP: ${ip}\n<tg-spoiler>${add_data}`;
		}
		let url = "https://api.telegram.org/bot" + BotToken + "/sendMessage?chat_id=" + ChatID + "&parse_mode=HTML&text=" + encodeURIComponent(msg);
		return fetch(url, {
			method: 'get',
			headers: {
				'Accept': 'text/html,application/xhtml+xml,application/xml;',
				'Accept-Encoding': 'gzip, deflate, br',
				'User-Agent': 'Mozilla/5.0 Chrome/90.0.4430.72'
			}
		});
	}
}

function base64Decode(str) {
	const bytes = new Uint8Array(atob(str).split('').map(c => c.charCodeAt(0)));
	const decoder = new TextDecoder('utf-8');
	return decoder.decode(bytes);
}

async function MD5MD5(text) {
	const encoder = new TextEncoder();
	const firstPass = await crypto.subtle.digest('MD5', encoder.encode(text));
	const firstPassArray = Array.from(new Uint8Array(firstPass));
	const firstHex = firstPassArray.map(b => b.toString(16).padStart(2, '0')).join('');
	const secondPass = await crypto.subtle.digest('MD5', encoder.encode(firstHex.slice(7, 27)));
	const secondPassArray = Array.from(new Uint8Array(secondPass));
	const secondHex = secondPassArray.map(b => b.toString(16).padStart(2, '0')).join('');
	return secondHex.toLowerCase();
}

function clashFix(content) {
	if (content.includes('wireguard') && !content.includes('remote-dns-resolve')) {
		let lines;
		if (content.includes('\r\n')) {
			lines = content.split('\r\n');
		} else {
			lines = content.split('\n');
		}
		let result = "";
		for (let line of lines) {
			if (line.includes('type: wireguard')) {
				const 备改内容 = `, mtu: 1280, udp: true`;
				const 正确内容 = `, mtu: 1280, remote-dns-resolve: true, udp: true`;
				result += line.replace(new RegExp(备改内容, 'g'), 正确内容) + '\n';
			} else {
				result += line + '\n';
			}
		}
		content = result;
	}
	return content;
}

async function proxyURL(proxyURL, url) {
	const URLs = await ADD(proxyURL);
	const fullURL = URLs[Math.floor(Math.random() * URLs.length)];
	let parsedURL = new URL(fullURL);
	console.log(parsedURL);
	let URLProtocol = parsedURL.protocol.slice(0, -1) || 'https';
	let URLHostname = parsedURL.hostname;
	let URLPathname = parsedURL.pathname;
	let URLSearch = parsedURL.search;
	if (URLPathname.charAt(URLPathname.length - 1) == '/') {
		URLPathname = URLPathname.slice(0, -1);
	}
	URLPathname += url.pathname;
	let newURL = `${URLProtocol}://${URLHostname}${URLPathname}${URLSearch}`;
	let response = await fetch(newURL);
	let newResponse = new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers: response.headers
	});
	newResponse.headers.set('X-New-URL', newURL);
	return newResponse;
}

async function getSUB(api, request, 追加UA, userAgentHeader) {
	if (!api || api.length === 0) {
		return [];
	} else api = [...new Set(api)]; 
	let newapi = "";
	let 订阅转换URLs = "";
	let 异常订阅 = "";
	const controller = new AbortController(); 
	const timeout = setTimeout(() => {
		controller.abort(); 
	}, 2000);

	try {
		const responses = await Promise.allSettled(api.map(apiUrl => getUrl(request, apiUrl, 追加UA, userAgentHeader).then(response => response.ok ? response.text() : Promise.reject(response))));
		const modifiedResponses = responses.map((response, index) => {
			if (response.status === 'rejected') {
				const reason = response.reason;
				if (reason && reason.name === 'AbortError') {
					return { status: '超时', value: null, apiUrl: api[index] };
				}
				console.error(`请求失败: ${api[index]}, 错误信息: ${reason.status} ${reason.statusText}`);
				return { status: '请求失败', value: null, apiUrl: api[index] };
			}
			return { status: response.status, value: response.value, apiUrl: api[index] };
		});

		for (const response of modifiedResponses) {
			if (response.status === 'fulfilled') {
				const content = await response.value || 'null';
				if (content.includes('proxies:')) {
					订阅转换URLs += "|" + response.apiUrl; 
				} else if (content.includes('outbounds"') && content.includes('inbounds"')) {
					订阅转换URLs += "|" + response.apiUrl; 
				} else if (content.includes('://')) {
					newapi += content + '\n'; 
				} else if (isValidBase64(content)) {
					newapi += base64Decode(content) + '\n'; 
				} else {
					const 异常订阅LINK = `trojan://CMLiussss@127.0.0.1:8888?security=tls&allowInsecure=1&type=tcp&headerType=none#%E5%BC%82%E5%B8%B8%E8%AE%A2%E9%98%85%20${response.apiUrl.split('://')[1].split('/')[0]}`;
					console.log('异常订阅: ' + 异常订阅LINK);
					异常订阅 += `${异常订阅LINK}\n`;
				}
			}
		}
	} catch (error) {
		console.error(error);
	} finally {
		clearTimeout(timeout);
	}
	const 订阅内容 = await ADD(newapi + 异常订阅);
	return [订阅内容, 订阅转换URLs];
}

async function getUrl(request, targetUrl, 追加UA, userAgentHeader) {
	const newHeaders = new Headers(request.headers);
	newHeaders.set("User-Agent", `${atob('djJyYXlOLzYuNDU=')} cmliu/CF-Workers-SUB ${追加UA}(${userAgentHeader})`);
	const modifiedRequest = new Request(targetUrl, {
		method: request.method,
		headers: newHeaders,
		body: request.method === "GET" ? null : request.body,
		redirect: "follow",
		cf: {
			insecureSkipVerify: true,
			allowUntrusted: true,
			validateCertificate: false
		}
	});
	return fetch(modifiedRequest);
}

function isValidBase64(str) {
	const cleanStr = str.replace(/\s/g, '');
	const base64Regex = /^[A-Za-z0-9+/=]+$/;
	return base64Regex.test(cleanStr);
}

async function 迁移地址列表(env, txt = 'ADD.txt') {
	const 旧数据 = await env.KV.get(`/${txt}`);
	const 新数据 = await env.KV.get(txt);
	if (旧数据 && !新数据) {
		await env.KV.put(txt, 旧数据);
		await env.KV.delete(`/${txt}`);
		return true;
	}
	return false;
}

async function KV(request, env, txt = 'ADD.txt', guest, mytoken, FileName, subProtocol, subConverter, subConfig, guestToken) {
	const url = new URL(request.url);
	try {
		if (request.method === "POST") {
			if (!env.KV) return new Response("未绑定KV空间", { status: 400 });
			try {
				const content = await request.text();
				await env.KV.put(txt, content);
				return new Response("保存成功");
			} catch (error) {
				console.error('保存KV时发生错误:', error);
				return new Response("保存失败: " + error.message, { status: 500 });
			}
		}
		let content = '';
		let hasKV = !!env.KV;
		if (hasKV) {
			try {
				content = await env.KV.get(txt) || '';
			} catch (error) {
				console.error('读取KV时发生错误:', error);
				content = '读取数据时发生错误: ' + error.message;
			}
		}
		const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${FileName}</title><script src="https://cdn.jsdelivr.net/npm/@keeex/qrcodejs-kx@1.0.2/qrcode.min.js"><\/script><style>*{margin:0;padding:0;box-sizing:border-box}:root{--p:#3b82f6;--s:#10b981;--bg0:#0f172a;--bg1:#1e293b;--bg2:#334155;--fg:#f1f5f9;--fg2:#cbd5e1;--bd:#475569}body{font-family:system-ui;background:linear-gradient(135deg,var(--bg0),#1a1f2e);color:var(--fg);min-height:100vh}.container{max-width:1200px;margin:0 auto;padding:20px}.header{text-align:center;margin-bottom:40px}.header h1{font-size:2.2em;background:linear-gradient(135deg,var(--p),var(--s));-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:10px}.header p{color:var(--fg2)}.tabs{display:flex;gap:10px;margin-bottom:30px;border-bottom:2px solid var(--bd);overflow-x:auto}.tab-btn{padding:10px 20px;background:0;border:none;color:var(--fg2);cursor:pointer;border-bottom:3px solid transparent;transition:.3s}.tab-btn:hover{color:var(--p)}.tab-btn.active{color:var(--p);border-bottom-color:var(--p)}.tab-content{display:none}.tab-content.active{display:block}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;margin-bottom:30px}.card{background:var(--bg1);border:1px solid var(--bd);border-radius:10px;padding:20px;transition:.3s}.card:hover{border-color:var(--p);transform:translateY(-3px);box-shadow:0 10px 30px rgba(59,130,246,.1)}.card-title{font-size:1em;font-weight:600;margin-bottom:12px;color:var(--fg)}.link{background:var(--bg2);border:1px solid var(--bd);border-radius:6px;padding:10px;margin-bottom:10px;font-size:.85em;word-break:break-all;font-family:monospace;cursor:pointer}.link:hover{background:var(--p);color:white}.qr{text-align:center;margin:15px auto;padding:10px;background:white;border-radius:6px;width:fit-content}.btn{padding:8px 16px;background:var(--p);color:white;border:none;border-radius:6px;cursor:pointer;font-weight:600;transition:.3s;margin-right:8px}.btn:hover{background:#1e40af}.btn-sec{background:var(--bg2);color:var(--fg)}.btn-sec:hover{background:var(--bd)}.btn-ok{background:var(--s)}.btn-ok:hover{background:#059669}.edit-area{background:var(--bg1);border:1px solid var(--bd);border-radius:8px;padding:20px;margin-top:20px}.editor{width:100%;min-height:350px;background:var(--bg2);color:var(--fg);border:1px solid var(--bd);border-radius:6px;padding:12px;font-family:monospace;font-size:.9em;resize:vertical}.cfg{background:var(--bg1);border:1px solid var(--bd);border-radius:8px;padding:15px}.cfg-row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--bd)}.cfg-row:last-child{border:0}.cfg-label{font-weight:600;color:var(--fg2)}.cfg-val{color:var(--p);font-family:monospace;word-break:break-all}.toggle{cursor:pointer;padding:10px;background:var(--bg2);border-radius:6px;user-select:none}.toggle:hover{background:var(--bd)}.toggle-icon{display:inline-block;transition:.3s}.toggle-icon.exp{transform:rotate(180deg)}.expand{max-height:0;overflow:hidden;transition:.3s}.expand.exp{max-height:2000px}.msg{padding:12px;border-radius:6px;margin-top:10px}.msg-ok{background:rgba(16,185,129,.1);color:var(--s);border:1px solid var(--s)}.msg-err{background:rgba(239,68,68,.1);color:#ef4444;border:1px solid #ef4444}.msg-load{background:rgba(59,130,246,.1);color:var(--p);border:1px solid var(--p)}@media(max-width:768px){.cards{grid-template-columns:1fr}.cfg-row{flex-direction:column}.cfg-val{margin-top:5px}}</style></head><body><div class="container"><div class="header"><h1>🚀 ${FileName}</h1><p>Hello</p></div><div class="tabs"><button class="tab-btn active" onclick="showTab('sub')">📱 订阅</button><button class="tab-btn" onclick="showTab('cfg')">⚙️ 配置</button><button class="tab-btn" onclick="showTab('edit')">✏️ 编辑</button></div><div id="sub" class="tab-content active"><div class="cards"><div class="card"><div class="card-title">🔄 自适应</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">📦 Base64</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}?b64</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🎮 Clash</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}?clash</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">📦 Singbox</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}?sb</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🌊 Surge</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}?surge</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🎈 Loon</div><div class="link" onclick="copy(this)">https://${url.hostname}/${mytoken}?loon</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div></div><div class="toggle" onclick="tog(this)"><span class="toggle-icon">▼</span> 👤 访客订阅</div><div class="expand"><div class="cards" style="margin-top:20px"><div class="card"><div class="card-title">🔄 自适应</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">📦 Base64</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&b64</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🎮 Clash</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&clash</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">📦 Singbox</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&sb</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🌊 Surge</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&surge</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🎈 Loon</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&loon</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div><div class="card"><div class="card-title">🎈 Quantumult X</div><div class="link" onclick="copy(this)">https://${url.hostname}/sub?token=${guestToken}&quanx</div><button class="btn" onclick="qr(this)">二维码</button><div class="qr" style="display:none;margin:15px auto;width:fit-content"></div></div></div></div></div><div id="cfg" class="tab-content"><div class="cfg"><div class="cfg-row"><span class="cfg-label">后端</span><span class="cfg-val">${subProtocol}://${subConverter}</span></div><div class="cfg-row"><span class="cfg-label">配置</span><span class="cfg-val">${subConfig}</span></div><div class="cfg-row"><span class="cfg-label">更新</span><span class="cfg-val">${SUBUpdateTime} 小时</span></div><div class="cfg-row"><span class="cfg-label">流量</span><span class="cfg-val">99 TB</span></div><div class="cfg-row"><span class="cfg-label">到期</span><span class="cfg-val">2099-12-31</span></div></div></div><div id="edit" class="tab-content"><div class="edit-area"><div style="margin-bottom:12px">编辑订阅节点（每行一个）</div>${hasKV ? `<textarea class="editor" id="ed">${content}<\/textarea><div style="margin-top:10px"><button class="btn btn-ok" onclick="save()">💾 保存</button><button class="btn btn-sec" onclick="rst()">↻ 重置</button></div><div id="msg"></div>` : '<p>请绑定 KV 命名空间</p>'}</div></div></div><script>function showTab(t){document.querySelectorAll('.tab-content').forEach(e=>e.classList.remove('active'));document.querySelectorAll('.tab-btn').forEach(e=>e.classList.remove('active'));document.getElementById(t).classList.add('active');event.target.classList.add('active')}function copy(e){const t=e.textContent.trim();navigator.clipboard.writeText(t).then(()=>{alert('✓ 已复制')}).catch(()=>{alert('✗ 复制失败')})}function qr(e){const t=e.parentElement.querySelector('.qr');if('none'===t.style.display){t.innerHTML='';t.style.display='block';new QRCode(t,{text:e.previousElementSibling.textContent,width:180,height:180,colorDark:'#000',colorLight:'#fff'})}else t.style.display='none'}function tog(e){const t=e.nextElementSibling;e.querySelector('.toggle-icon').classList.toggle('exp');t.classList.toggle('exp')}function save(){const e=document.getElementById('ed'),t=document.getElementById('msg');if(!e.value.trim())return void(t.innerHTML='<div class="msg msg-err">内容不能为空</div>');t.innerHTML='<div class="msg msg-load">⏳ 保存中...</div>';fetch(window.location.href,{method:'POST',body:e.value,headers:{'Content-Type':'text/plain;charset=UTF-8'}}).then(e=>{if(e.ok)return t.innerHTML='<div class="msg msg-ok">✓ 保存成功</div>',setTimeout(()=>{t.innerHTML=''},2e3),Promise.resolve();throw new Error('保存失败')}).catch(e=>{t.innerHTML='<div class="msg msg-err">✗ '+e.message+'<\/div>'})}function rst(){confirm('确定重置？')&&(document.getElementById('ed').value='',document.getElementById('msg').innerHTML='<div class="msg msg-ok">✓ 已重置<\/div>',setTimeout(()=>{document.getElementById('msg').innerHTML=''},2e3))}<\/script></body></html>`;
		return new Response(html, {
			headers: { "Content-Type": "text/html;charset=utf-8" }
		});
	} catch (error) {
		console.error('处理请求时发生错误:', error);
		return new Response("服务器错误: " + error.message, {
			status: 500,
			headers: { "Content-Type": "text/plain;charset=utf-8" }
		});
	}
}
