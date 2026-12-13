// Teks Inggris materi Belajar. Struktur (simpul, koordinat, urutan langkah) tetap di topics.ts; berkas ini hanya menimpa teksnya.
// Bidang yang tidak ditulis di sini memakai nilai asli (mis. perintah yang sama di kedua bahasa). Susunan larik harus sejajar dengan topics.ts.
import type { TStep } from './topics';

export interface StepText extends Partial<Pick<TStep, 'title' | 'info' | 'note' | 'size' | 'why' | 'real' | 'tryit' | 'downLabel'>> { facts: Array<[string, string]>; fail?: Array<[string, string]> }
export interface TopicText { category: string; title: string; sub: string; overview: string; problem?: string; facts: Array<[string, string]>; myths?: Array<[string, string]>; nodes: Array<[string, string?]>; steps: StepText[] }

export const EN_TEXT: Record<string, TopicText> = {
  "alur-dasar": {
 "category": "Basics",
 "title": "Basic app flow",
 "sub": "From a user opening a site to the page appearing",
 "overview": "The user types the site name. DNS translates it into a server address. The web server receives the request and forwards it to the app. The app fetches data from the database, builds the page and sends it back.",
 "facts": [
  [
   "Order",
   "DNS, web server, app, database"
  ],
  [
   "Total time",
   "about 100 to 300 ms"
  ],
  [
   "Web server",
   "Usually Nginx or Apache"
  ],
  [
   "App",
   "Your code (Node, PHP, Python, and others)"
  ]
 ],
 "nodes": [
  [
   "User",
   "browser or phone"
  ],
  [
   "DNS",
   "the internet's address book"
  ],
  [
   "Web server",
   "Nginx"
  ],
  [
   "App",
   "your code"
  ],
  [
   "Database",
   "permanent data"
  ]
 ],
 "steps": [
  {
   "title": "Look up the server address",
   "info": "Where is toko.com? -> 203.0.113.10",
   "note": "The user types the site name. The computer does not know where the server is, so it asks DNS, like the internet's phone book.",
   "facts": [
    [
     "Question",
     "Where is toko.com?"
    ],
    [
     "Answer",
     "203.0.113.10"
    ],
    [
     "Duration",
     "about 20 to 100 ms"
    ]
   ],
   "why": "People remember names easily, computers only understand numbers (IP addresses). DNS translates between the two. The result is cached for a while so it does not have to ask all the time.",
   "real": "toko.com   A   203.0.113.10   (TTL 300 seconds)",
   "fail": [
    [
     "The site still opens the old server after moving",
     "The old DNS answer is still cached (TTL). Wait for the TTL to run out, or lower the TTL before moving servers."
    ],
    [
     "DNS_PROBE_FINISHED_NXDOMAIN",
     "The domain name is not registered or was mistyped."
    ]
   ],
   "tryit": "nslookup toko.com"
  },
  {
   "title": "Ask the server for the page",
   "info": "GET /produk/12 (toko.com)",
   "note": "The browser connects to that address over HTTPS and asks for the page. The web server is the receptionist: every outside request goes through it first.",
   "facts": [
    [
     "Address",
     "203.0.113.10 : 443"
    ],
    [
     "Content",
     "GET /produk/12"
    ],
    [
     "Encrypted",
     "Yes (HTTPS)"
    ]
   ],
   "size": "0.5 KB",
   "why": "The app is not exposed to the internet directly. The web server in front handles connections, HTTPS and static files, so the app can focus on logic.",
   "real": "GET /produk/12 HTTP/2\nHost: toko.com\nCookie: sesi=abc123",
   "fail": [
    [
     "Connection timed out",
     "The server is down, or a firewall is blocking port 443."
    ],
    [
     "Insecure certificate warning",
     "The HTTPS certificate has expired or does not match the site name."
    ]
   ],
   "tryit": "curl -I https://toko.com"
  },
  {
   "title": "Forward to the app",
   "info": "Nginx forwards to the app :3000",
   "note": "Nginx forwards the request to the app, which decides the answer: check login, fetch data, build the page.",
   "facts": [
    [
     "Direction",
     "Nginx to the app :3000"
    ],
    [
     "App address",
     "Usually internal only"
    ],
    [
     "Term",
     "reverse proxy"
    ]
   ],
   "why": "It separates the receptionist from the kitchen. The app does not need to be exposed to the internet, so it is safer and easier to manage.",
   "real": "location / {\n  proxy_pass http://127.0.0.1:3000;\n}",
   "fail": [
    [
     "502 Bad Gateway",
     "The app is down or not listening on that port. Check whether the process is running."
    ],
    [
     "504 Gateway Timeout",
     "The app took too long to answer, for example because of a slow query. Check the app log."
    ]
   ],
   "tryit": "ss -ltnp | grep 3000"
  },
  {
   "title": "Fetch data from the database",
   "info": "SELECT nama, harga FROM produk WHERE id=12",
   "note": "The app needs the data of product 12. It is stored permanently in the database, so the app asks there.",
   "facts": [
    [
     "Question",
     "Product number 12"
    ],
    [
     "Language",
     "SQL"
    ],
    [
     "Duration",
     "about 5 to 50 ms"
    ]
   ],
   "size": "0.2 KB",
   "why": "The app does not store permanent data because it would be lost on restart. A database is built specifically to store, search and keep data intact.",
   "real": "SELECT nama, harga FROM produk WHERE id = 12;\n-> Kopi Arabika | 85000",
   "fail": [
    [
     "Too many connections",
     "Too many connections to the database at once. Limit the app's connection pool or raise the database limit."
    ],
    [
     "Page is slow when busy",
     "A query without an index, or an overwhelmed database. Check the slow query log."
    ]
   ],
   "tryit": "SHOW PROCESSLIST;   (in MySQL)"
  },
  {
   "title": "Database answers",
   "info": "Arabica Coffee, Rp 85,000",
   "note": "The database returns the data. The app turns it into an HTML page (or JSON for a mobile app).",
   "facts": [
    [
     "Answer content",
     "product name and price"
    ],
    [
     "Next",
     "The app builds the page"
    ],
    [
     "Format",
     "HTML or JSON"
    ]
   ],
   "why": "Division of labor: the database only knows data, the app knows how to display it.",
   "real": "{\"nama\":\"Kopi Arabika\",\"harga\":85000}",
   "fail": [
    [
     "Data shows empty or wrong",
     "The query has the wrong condition, or the data has not been saved. Check directly in the database."
    ]
   ],
   "tryit": "SELECT * FROM produk WHERE id = 12;"
  },
  {
   "title": "Page reaches the user",
   "info": "200 OK (text/html)",
   "note": "The answer returns through the web server to the browser, which displays it. The whole trip usually finishes in a fraction of a second.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Size",
     "about 12 KB"
    ],
    [
     "Total time",
     "100 to 300 ms"
    ]
   ],
   "size": "12 KB",
   "why": "The status code tells the result: 200 success, 404 not found, 500 error in the app, 502/504 a problem between the web server and the app.",
   "real": "HTTP/2 200\ncontent-type: text/html\ncontent-length: 12288",
   "fail": [
    [
     "Page appears but is very slow",
     "Find which stage the time goes to: DNS, app or database. This is where a cache (Redis) helps."
    ]
   ],
   "tryit": "curl -o /dev/null -s -w \"%{time_total}\\n\" https://toko.com"
  }
 ],
 "problem": "When someone opens a site, several components work in sequence. If you know the order, you know where to look when something breaks: is a page that fails to appear DNS's fault, the web server's, the app's, or the database's?",
 "myths": [
  [
   "The web server and the app are the same.",
   "They differ. The web server (for example Nginx) is the receptionist that receives and forwards requests. The app (your code) does the thinking and builds the answer."
  ],
  [
   "The database may be opened directly to the internet for easy access.",
   "No. Only the app should connect to the database. The database port is closed from outside so it cannot be attacked directly."
  ]
 ]
},
  "redis-miss": {
 "category": "Redis (cache)",
 "title": "Redis: data not there yet",
 "sub": "First request, slower",
 "overview": "The app always asks Redis first. If the data is not there yet (called a miss), the app asks the database, then stores the answer in Redis for the next requests.",
 "facts": [
  [
   "Pattern",
   "cache-aside (ask Redis first)"
  ],
  [
   "Redis",
   "Keeps data in memory (RAM)"
  ],
  [
   "Redis speed",
   "under 1 ms"
  ],
  [
   "Expiry",
   "TTL, for example 300 seconds"
  ]
 ],
 "nodes": [
  [
   "User",
   "browser or phone"
  ],
  [
   "App",
   "your code"
  ],
  [
   "Redis",
   "in-memory cache"
  ],
  [
   "Database",
   "permanent data"
  ]
 ],
 "steps": [
  {
   "title": "User requests product data",
   "info": "GET /produk/12",
   "note": "The user opens the page of product 12 for the first time.",
   "facts": [
    [
     "Request",
     "GET /produk/12"
    ],
    [
     "Redis status",
     "Still empty"
    ],
    [
     "User goes to",
     "The app"
    ]
   ]
  },
  {
   "title": "Check Redis first",
   "info": "GET produk:12",
   "note": "The app does not go straight to the database. It first asks Redis: is there already a copy of product 12?",
   "facts": [
    [
     "Command",
     "GET produk:12"
    ],
    [
     "Duration",
     "under 1 ms"
    ],
    [
     "Why first",
     "Redis is in memory, much faster"
    ]
   ],
   "size": "40 B",
   "why": "A question to Redis is cheap. If the answer is there, the more expensive trip to the database can be skipped.",
   "real": "$ redis-cli GET produk:12",
   "fail": [
    [
     "App errors when Redis is down",
     "The app has no fallback. Handle Redis failures by going straight to the database so the site keeps working, just slower."
    ]
   ],
   "tryit": "redis-cli PING"
  },
  {
   "title": "Redis: not there (miss)",
   "info": "(nil) means empty",
   "note": "Redis answers empty. This is the first request, so nothing is stored yet. This is called a cache miss.",
   "facts": [
    [
     "Answer",
     "(nil)"
    ],
    [
     "Meaning",
     "Cache miss"
    ],
    [
     "Next step",
     "Ask the database"
    ]
   ],
   "size": "10 B",
   "why": "The cache is deliberately empty at the start and fills itself from real requests. Things that are rarely requested do not take up memory.",
   "real": "$ redis-cli GET produk:12\n(nil)",
   "fail": [
    [
     "Almost every request misses",
     "The key differs on every request, or the TTL is too short. Check key naming and the TTL."
    ]
   ],
   "tryit": "redis-cli INFO stats | grep keyspace"
  },
  {
   "title": "Ask the database",
   "info": "SELECT ... WHERE id=12",
   "note": "Because Redis is empty, the app has to ask the database. This is the slow step that loads the database.",
   "facts": [
    [
     "Command",
     "SELECT ... WHERE id=12"
    ],
    [
     "Duration",
     "about 30 ms"
    ],
    [
     "Load",
     "One query to the database"
    ]
   ],
   "size": "0.2 KB",
   "why": "The database is the source of truth. Only it may be the source of the original data.",
   "real": "SELECT nama, harga FROM produk WHERE id = 12;",
   "fail": [
    [
     "Database slow when many misses happen at once",
     "Thousands of requests for the same key miss together and all go to the database (called a cache stampede). Use a lock or a queue so only one request fills the cache."
    ]
   ],
   "tryit": "SHOW PROCESSLIST;   (in MySQL)"
  },
  {
   "title": "Database answers",
   "info": "Arabica Coffee, Rp 85,000",
   "note": "The database returns the product data to the app.",
   "facts": [
    [
     "Answer",
     "Arabica Coffee, 85,000"
    ],
    [
     "Total time so far",
     "about 35 ms"
    ],
    [
     "Next",
     "Store in Redis"
    ]
   ]
  },
  {
   "title": "Store a copy in Redis",
   "info": "SET produk:12 ... EX 300",
   "note": "The app stores the answer in Redis for 300 seconds so the next requests do not need the database.",
   "facts": [
    [
     "Command",
     "SET produk:12 ... EX 300"
    ],
    [
     "TTL",
     "300 seconds (5 minutes)"
    ],
    [
     "After that",
     "Removed automatically by Redis"
    ]
   ],
   "size": "0.2 KB",
   "why": "The TTL prevents old data from being kept forever. Without a TTL, a price change in the database would never be seen by users.",
   "real": "$ redis-cli SET produk:12 '{\"nama\":\"Kopi Arabika\",\"harga\":85000}' EX 300\nOK\n$ redis-cli TTL produk:12\n(integer) 297",
   "fail": [
    [
     "Price was changed but users still see the old price",
     "The copy in Redis has not expired. Delete the key when the data changes (DEL produk:12) or use a shorter TTL."
    ],
    [
     "Redis memory is full",
     "Too much is stored without a TTL. Set maxmemory and an eviction policy."
    ]
   ],
   "tryit": "redis-cli TTL produk:12"
  },
  {
   "title": "Answer sent to the user",
   "info": "200 OK",
   "note": "The user receives the page. This request is slower because it had to go through the database, but the next ones will be fast.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Total",
     "about 40 ms"
    ],
    [
     "Next",
     "Cache hit (see the next topic)"
    ]
   ],
   "size": "12 KB"
  }
 ],
 "problem": "A database is good but relatively slow, and the number of questions it can answer is limited. If a thousand people ask for the same product, the database answers the same question a thousand times. Redis keeps the answer in memory so repeated questions do not need to reach the database.",
 "myths": [
  [
   "Redis replaces the database.",
   "No. Redis is a temporary copy in memory. The real source of data is still the database; if Redis is emptied, no data is lost."
  ]
 ]
},
  "redis-hit": {
 "category": "Redis (cache)",
 "title": "Redis: data already there",
 "sub": "Next requests, very fast",
 "overview": "The app asks Redis and the data is already there (a cache hit). The app answers the user straight away without touching the database at all.",
 "facts": [
  [
   "Result",
   "Cache hit"
  ],
  [
   "Database",
   "Not touched"
  ],
  [
   "Duration",
   "about 2 ms (versus 40 ms)"
  ],
  [
   "Valid",
   "Until the TTL runs out"
  ]
 ],
 "nodes": [
  [
   "User",
   "browser or phone"
  ],
  [
   "App",
   "your code"
  ],
  [
   "Redis",
   "already holds produk:12"
  ],
  [
   "Database",
   "idle"
  ]
 ],
 "steps": [
  {
   "title": "Another user requests the same data",
   "info": "GET /produk/12",
   "note": "The next user opens product 12, a few minutes after the first user.",
   "facts": [
    [
     "Request",
     "GET /produk/12"
    ],
    [
     "Redis status",
     "Already holds produk:12"
    ],
    [
     "TTL left",
     "about 250 seconds"
    ]
   ]
  },
  {
   "title": "Check Redis",
   "info": "GET produk:12",
   "note": "The app asks Redis first, as usual.",
   "facts": [
    [
     "Command",
     "GET produk:12"
    ],
    [
     "Duration",
     "under 1 ms"
    ],
    [
     "Redis",
     "Looks in memory"
    ]
   ],
   "size": "40 B",
   "real": "$ redis-cli GET produk:12",
   "tryit": "redis-cli GET produk:12"
  },
  {
   "title": "Redis: found it! (hit)",
   "info": "{\"nama\":\"Kopi Arabika\",\"harga\":85000}",
   "note": "Redis has the answer right away. This is called a cache hit. The database does not need to be asked at all.",
   "facts": [
    [
     "Answer",
     "Full product data"
    ],
    [
     "Meaning",
     "Cache hit"
    ],
    [
     "Database",
     "Not touched"
    ]
   ],
   "size": "0.2 KB",
   "why": "This is the point of a cache: the same answer is given again and again without repeating expensive work.",
   "real": "$ redis-cli GET produk:12\n\"{\\\"nama\\\":\\\"Kopi Arabika\\\",\\\"harga\\\":85000}\"",
   "fail": [
    [
     "User sees old data",
     "The copy in the cache has not expired after the data changed. Delete the key when the data changes, or shorten the TTL."
    ]
   ],
   "tryit": "redis-cli TTL produk:12"
  },
  {
   "title": "Answered straight to the user",
   "info": "200 OK",
   "note": "The app builds the page from the cached data and sends it. About 2 ms in total versus 40 ms without a cache, and the database is completely idle.",
   "facts": [
    [
     "Total",
     "about 2 ms"
    ],
    [
     "Without cache",
     "about 40 ms"
    ],
    [
     "Database load",
     "Zero"
    ]
   ],
   "size": "12 KB",
   "why": "With 10,000 users per minute on the same page, the database answers only about once per TTL, not 10,000 times.",
   "real": "Without Redis:   10,000 queries / minute to the database\nWith Redis:      ~1 query per 5 minutes",
   "fail": [
    [
     "Redis is fast but the app is still slow",
     "The bottleneck may be elsewhere (code, network). Measure the time of each stage."
    ]
   ],
   "tryit": "redis-cli INFO stats | grep keyspace_hits"
  }
 ],
 "problem": "Once a copy is stored, the thousands of requests that follow no longer need to bother the database. That is what a cache is for: higher speed for users and a lighter load on the database.",
 "myths": [
  [
   "A cache always gives the latest data.",
   "Quite the opposite: data in the cache can be older than the database until its TTL runs out or its key is deleted. That is the price of speed."
  ]
 ]
},
  "load-balancer": {
 "category": "Scale and availability",
 "title": "Load balancer",
 "sub": "Many app servers, one entry point",
 "overview": "A load balancer is the single entry point. It spreads requests over several app servers in turn (round robin) and regularly checks the health of each; a dead server is skipped automatically.",
 "facts": [
  [
   "How it splits",
   "Round robin (in turn)"
  ],
  [
   "Checks",
   "Periodic health check"
  ],
  [
   "User-facing address",
   "Just one (the load balancer)"
  ],
  [
   "Examples",
   "Nginx, HAProxy, AWS ALB"
  ]
 ],
 "nodes": [
  [
   "User",
   "many people"
  ],
  [
   "Load balancer",
   "single entry point"
  ],
  [
   "App 1",
   "10.0.0.11"
  ],
  [
   "App 2",
   "10.0.0.12"
  ],
  [
   "App 3",
   "10.0.0.13"
  ]
 ],
 "steps": [
  {
   "title": "All users come to one address",
   "info": "toko.com -> load balancer",
   "note": "The address toko.com points to the load balancer, not to any app server. Users do not need to know how many servers are behind it.",
   "facts": [
    [
     "Public address",
     "Only one"
    ],
    [
     "Job",
     "Receive and distribute"
    ],
    [
     "Users",
     "Do not know the servers behind"
    ]
   ],
   "why": "A single entry point means you are free to add, replace or shut down servers behind it without users noticing.",
   "real": "toko.com   A   203.0.113.10   (load balancer address)",
   "fail": [
    [
     "The whole site is down although the app servers are healthy",
     "The load balancer itself has a problem. It is a single point of failure; in critical systems, run two."
    ]
   ],
   "tryit": "nslookup toko.com"
  },
  {
   "title": "Request 1 goes to App 1",
   "info": "Turn 1: App 1",
   "note": "The load balancer distributes requests in turn. The first request is sent to App 1.",
   "facts": [
    [
     "Method",
     "Round robin"
    ],
    [
     "Turn",
     "1 of 3"
    ],
    [
     "Destination",
     "10.0.0.11:3000"
    ]
   ],
   "why": "Taking turns is simple and fair when all servers are equal. Other methods exist, for example sending to the least busy server (least connections).",
   "real": "upstream toko {\n  server 10.0.0.11:3000;\n  server 10.0.0.12:3000;\n  server 10.0.0.13:3000;\n}",
   "fail": [
    [
     "One server is always overwhelmed",
     "The servers are not equal, or some requests are far heavier. Consider least connections or weights."
    ]
   ],
   "tryit": "curl -s https://toko.com/whoami"
  },
  {
   "title": "Request 2 goes to App 2",
   "info": "Turn 2: App 2",
   "note": "The next request is sent to the second server.",
   "facts": [
    [
     "Turn",
     "2 of 3"
    ],
    [
     "Destination",
     "10.0.0.12:3000"
    ],
    [
     "User",
     "Does not notice the switch"
    ]
   ]
  },
  {
   "title": "Request 3 goes to App 3",
   "info": "Turn 3: App 3, then back to 1",
   "note": "The third turn goes to App 3. After that it returns to App 1 and repeats.",
   "facts": [
    [
     "Turn",
     "3 of 3"
    ],
    [
     "Next",
     "Back to App 1"
    ],
    [
     "Result",
     "Load is spread evenly"
    ]
   ]
  },
  {
   "title": "App 2 dies: detected",
   "info": "health check /health: timeout, marked DEAD",
   "note": "App 2 suddenly dies. The load balancer regularly calls /health on each server; this time App 2 does not answer, so it is marked dead.",
   "facts": [
    [
     "Check",
     "GET /health every few seconds"
    ],
    [
     "Result",
     "No answer (timeout)"
    ],
    [
     "Action",
     "App 2 is removed from the rotation"
    ]
   ],
   "why": "Without a health check, the load balancer keeps sending users to a dead server and some users see errors.",
   "real": "upstream toko {\n  server 10.0.0.12:3000 max_fails=3 fail_timeout=10s;\n}",
   "fail": [
    [
     "Occasional 502 for some users",
     "The dead server was not detected yet (health check interval too long). Shorten the interval or reduce max_fails."
    ]
   ],
   "tryit": "curl -s -o /dev/null -w \"%{http_code}\\n\" http://10.0.0.12:3000/health"
  },
  {
   "title": "Traffic is redirected to the healthy ones",
   "info": "New requests only to App 1 and 3",
   "note": "The following requests are split only between App 1 and 3. Users see no problem at all, even though one server is down.",
   "facts": [
    [
     "Active servers",
     "App 1 and 3"
    ],
    [
     "Dead server",
     "App 2 (skipped)"
    ],
    [
     "Impact on users",
     "Almost none"
    ]
   ],
   "why": "This is the main value of a load balancer: availability. Servers may die or be updated one by one without the site going down.",
   "real": "10:02:11  app2  health FAIL (timeout)\n10:02:11  lb    app2 removed from rotation\n10:02:12  lb    requests -> app1, app3",
   "fail": [
    [
     "Capacity drops when one server dies",
     "The two remaining servers carry the load of three. Keep spare capacity."
    ]
   ],
   "tryit": "curl -s https://toko.com/whoami"
  },
  {
   "title": "Answer returns through the load balancer",
   "info": "200 OK from App 3",
   "note": "The answer from the app server returns through the load balancer to the user, who does not know which server answered.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Answered by",
     "App 3"
    ],
    [
     "Visible to the user",
     "Only toko.com"
    ]
   ]
  }
 ],
 "problem": "One app server has its limits. If users keep growing, or that server dies, the site goes down with it. With several app servers behind one entry point, the load is shared and the site stays up even if one server dies.",
 "myths": [
  [
   "Users know which server serves them.",
   "No. Users only know one address. Which server gets the request is decided behind the scenes."
  ],
  [
   "A load balancer is only for big sites.",
   "It is useful for small sites too that need to stay up while one server is updated or dies."
  ]
 ]
},
  "lengkap": {
 "category": "Scale and availability",
 "title": "The full combination",
 "sub": "Load balancer, Redis and database (login and sessions)",
 "overview": "The user logs in through the load balancer to one of the apps. The app checks the account in the database, then stores the login session in Redis. The next click may be served by any app because they all read the same session from Redis.",
 "facts": [
  [
   "Session",
   "Stored in Redis, not in the app"
  ],
  [
   "Account",
   "Stored in the database"
  ],
  [
   "Cookie",
   "Contains only the session ID"
  ],
  [
   "Result",
   "The user stays logged in on any server"
  ]
 ],
 "nodes": [
  [
   "User",
   "browser or phone"
  ],
  [
   "Load balancer",
   "entry point"
  ],
  [
   "App 1",
   "serves the login"
  ],
  [
   "App 2",
   "serves the next click"
  ],
  [
   "Redis",
   "stores the session"
  ],
  [
   "Database",
   "stores accounts"
  ]
 ],
 "steps": [
  {
   "title": "Login: send email and password",
   "info": "POST /login",
   "note": "The user fills in email and password and presses Sign in. The request arrives at the load balancer.",
   "facts": [
    [
     "Request",
     "POST /login"
    ],
    [
     "Content",
     "email and password"
    ],
    [
     "Encrypted",
     "Yes (HTTPS)"
    ]
   ],
   "real": "POST /login HTTP/2\nHost: toko.com\n\nemail=budi@mail.com&password=********",
   "fail": [
    [
     "Password visible on the network",
     "The site uses plain HTTP. Always use HTTPS for the login page."
    ]
   ],
   "tryit": "curl -I https://toko.com/login"
  },
  {
   "title": "Forwarded to App 1",
   "info": "Turn: App 1",
   "note": "The load balancer picks App 1 to process this login.",
   "facts": [
    [
     "Chosen",
     "App 1"
    ],
    [
     "Method",
     "Round robin"
    ],
    [
     "User",
     "Does not know which server"
    ]
   ]
  },
  {
   "title": "Check the account in the database",
   "info": "SELECT * FROM users WHERE email=...",
   "note": "App 1 matches the email and password against the account data in the database.",
   "facts": [
    [
     "Checked",
     "Email and password hash"
    ],
    [
     "Result",
     "Match (user id 7)"
    ],
    [
     "Stored in",
     "Database"
    ]
   ],
   "why": "An account is permanent data, so it belongs in the database. Passwords are not stored in plain text, only their hash.",
   "real": "SELECT id, password_hash FROM users WHERE email = 'budi@mail.com';\n-> 7 | $2b$12$...",
   "fail": [
    [
     "Login often fails even when correct",
     "A difference in upper/lower case in the email, or the hash was made differently from the one used at registration."
    ]
   ],
   "tryit": "SELECT COUNT(*) FROM users;"
  },
  {
   "title": "Store the login session in Redis",
   "info": "SET sesi:abc123 {\"user\":7} EX 1800",
   "note": "Because it matches, App 1 creates a session and stores it in Redis, not in its own memory. The session is valid for 30 minutes.",
   "facts": [
    [
     "Command",
     "SET sesi:abc123 ... EX 1800"
    ],
    [
     "Content",
     "user id 7"
    ],
    [
     "Valid for",
     "30 minutes"
    ]
   ],
   "why": "Keeping sessions in a shared place makes the apps \"memoryless\": any server can serve the user, and a server may die at any time.",
   "real": "$ redis-cli SET sesi:abc123 '{\"user\":7}' EX 1800\nOK",
   "fail": [
    [
     "User is logged out after a few minutes",
     "The session TTL is too short, or Redis was emptied (restart without persistence). Extend the TTL or enable persistence."
    ]
   ],
   "tryit": "redis-cli TTL sesi:abc123"
  },
  {
   "title": "Login succeeds, cookie is sent",
   "info": "200 OK + Set-Cookie: sesi=abc123",
   "note": "The user receives a cookie containing a random session ID (abc123), not the login data. The browser sends it back with every following request.",
   "facts": [
    [
     "Cookie",
     "sesi=abc123"
    ],
    [
     "Cookie content",
     "Only a random ID"
    ],
    [
     "Real data",
     "In Redis"
    ]
   ],
   "why": "The user only holds a ticket (the ID), not the data, so they cannot invent or change their identity.",
   "real": "HTTP/2 200\nSet-Cookie: sesi=abc123; HttpOnly; Secure; SameSite=Lax",
   "fail": [
    [
     "User does not stay logged in across HTTPS and HTTP",
     "A cookie marked Secure is only sent over HTTPS. Use HTTPS across the whole site."
    ]
   ],
   "tryit": "curl -I https://toko.com/login"
  },
  {
   "title": "Click the next page (carrying the cookie)",
   "info": "GET /akun (Cookie: sesi=abc123)",
   "note": "The user opens their account page. The browser automatically includes the session cookie.",
   "facts": [
    [
     "Request",
     "GET /akun"
    ],
    [
     "Cookie",
     "sesi=abc123"
    ],
    [
     "Chosen",
     "The load balancer picks again"
    ]
   ]
  },
  {
   "title": "This time App 2 serves it",
   "info": "Turn: App 2",
   "note": "The load balancer picks App 2. This app has never seen this user, so without a shared session store the user would be treated as not logged in.",
   "facts": [
    [
     "Chosen",
     "App 2"
    ],
    [
     "Knows this user?",
     "Not yet"
    ],
    [
     "Solution",
     "Ask Redis"
    ]
   ]
  },
  {
   "title": "App 2 checks the session in Redis",
   "info": "GET sesi:abc123 -> {\"user\":7}",
   "note": "App 2 reads the session from Redis and immediately knows this user is user 7, already logged in. It does not need to know anything about App 1.",
   "facts": [
    [
     "Command",
     "GET sesi:abc123"
    ],
    [
     "Answer",
     "{\"user\":7}"
    ],
    [
     "Result",
     "User recognized"
    ]
   ],
   "why": "This is the core of the pattern: all apps read the same source, so it no longer matters which one serves the request.",
   "real": "$ redis-cli GET sesi:abc123\n\"{\\\"user\\\":7}\"",
   "fail": [
    [
     "Session not found even though the user just logged in",
     "The apps use different Redis instances (different address/database number). Make sure all apps point to the same Redis."
    ]
   ],
   "tryit": "redis-cli GET sesi:abc123"
  },
  {
   "title": "The user stays logged in",
   "info": "200 OK (Budi's account page)",
   "note": "The account page appears without asking to log in again. The user does not realize that two different servers served the two clicks.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Served by",
     "App 2"
    ],
    [
     "Log in again?",
     "Not needed"
    ]
   ],
   "why": "The end result: you can add servers to the site, or one server can die, without users losing their login sessions.",
   "real": "HTTP/2 200\n<h1>Akun Budi</h1>",
   "fail": [
    [
     "Users are often asked to log in again",
     "Check the session TTL, Redis stability, and whether all apps use the same Redis."
    ]
   ],
   "tryit": "redis-cli INFO keyspace"
  }
 ],
 "problem": "Once there are many app servers, a new problem appears: a user logs in on App 1, but the next click is served by App 2, which does not know they are logged in. The solution is to keep sessions in a shared place, namely Redis.",
 "myths": [
  [
   "A cookie stores the user's login data.",
   "A cookie only contains a random session ID. The real data lives on the server side (Redis), so the user cannot change it themselves."
  ]
 ]
},
  "antrean": {
 "category": "Background tasks",
 "title": "Task queue",
 "sub": "Slow work does not make users wait",
 "overview": "The app puts a task note in a queue (for example in Redis) and answers the user straight away. A worker, a separate process, takes tasks from the queue and does them on its own.",
 "facts": [
  [
   "Queue",
   "List of waiting tasks"
  ],
  [
   "Worker",
   "The process that does the tasks"
  ],
  [
   "Example tasks",
   "Email, reports, image processing"
  ],
  [
   "Benefit",
   "Users do not wait"
  ]
 ],
 "nodes": [
  [
   "User",
   "browser or phone"
  ],
  [
   "App",
   "your code"
  ],
  [
   "Queue",
   "in Redis"
  ],
  [
   "Worker",
   "background worker"
  ],
  [
   "Email service",
   "SMTP"
  ]
 ],
 "steps": [
  {
   "title": "The user presses Sign up",
   "info": "POST /daftar",
   "note": "Registration needs to send a welcome email. Sending an email can take 2 to 5 seconds.",
   "facts": [
    [
     "Request",
     "POST /daftar"
    ],
    [
     "Heavy work",
     "Send email (2 to 5 seconds)"
    ],
    [
     "Without a queue",
     "The user waits for everything"
    ]
   ]
  },
  {
   "title": "Record the task in the queue",
   "info": "LPUSH antrean:email {...}",
   "note": "The app does not send the email itself. It puts a note \"send email to budi@mail.com\" in the queue, then it is done.",
   "facts": [
    [
     "Command",
     "LPUSH antrean:email"
    ],
    [
     "Duration",
     "under 1 ms"
    ],
    [
     "Note content",
     "To whom and which email"
    ]
   ],
   "size": "0.1 KB",
   "why": "Recording a task takes a fraction of a millisecond, while sending an email can take seconds. They are separated so the user does not wait.",
   "real": "$ redis-cli LPUSH antrean:email '{\"to\":\"budi@mail.com\",\"template\":\"selamat-datang\"}'\n(integer) 1",
   "fail": [
    [
     "The queue keeps growing",
     "Workers are slower than the incoming tasks, or dead. Add workers or check the worker log."
    ],
    [
     "Tasks lost after Redis restarts",
     "The queue is in memory without persistence. Enable persistence (AOF or RDB) or use a dedicated broker such as RabbitMQ."
    ]
   ],
   "tryit": "redis-cli LLEN antrean:email"
  },
  {
   "title": "The user is answered immediately",
   "info": "201 Created",
   "note": "Because it only recorded the task, the app answers \"registration received\" in about 50 ms. The email has not been sent, but it is guaranteed to follow.",
   "facts": [
    [
     "Status",
     "201 Created"
    ],
    [
     "Duration",
     "about 50 ms"
    ],
    [
     "Email",
     "Not sent yet, will follow"
    ]
   ],
   "size": "0.1 KB",
   "why": "The user does not care exactly when the email is sent; what matters is that the screen does not freeze.",
   "real": "HTTP/2 201\n{\"status\":\"diterima\"}",
   "fail": [
    [
     "The user says the email did not arrive",
     "The task is still queued or failed. Check the queue length and the worker log, not the app."
    ]
   ],
   "tryit": "redis-cli LLEN antrean:email"
  },
  {
   "title": "A worker takes the task",
   "info": "BRPOP antrean:email",
   "note": "A worker is a separate process that keeps waiting on the queue. As soon as there is a task, it takes it.",
   "facts": [
    [
     "Command",
     "BRPOP antrean:email"
    ],
    [
     "Behavior",
     "Waits until there is a task"
    ],
    [
     "Many workers",
     "Each task is taken by one worker"
    ]
   ],
   "size": "0.1 KB",
   "why": "A worker sleeps until there is a task so it does not drain the CPU. Several workers can share one queue and each takes different tasks.",
   "real": "$ redis-cli BRPOP antrean:email 0\n1) \"antrean:email\"\n2) \"{\\\"to\\\":\\\"budi@mail.com\\\",...}\"",
   "fail": [
    [
     "One task is done twice",
     "A worker died mid-job and the task was returned to the queue. Make tasks safe to repeat (for example check first whether the email was already sent)."
    ]
   ],
   "tryit": "redis-cli LLEN antrean:email"
  },
  {
   "title": "The worker sends the email",
   "info": "SMTP: send to budi@mail.com",
   "note": "The worker contacts the email service and sends the message. It can take a few seconds, and no user is waiting.",
   "facts": [
    [
     "Duration",
     "2 to 5 seconds"
    ],
    [
     "Sender",
     "The worker, not the app"
    ],
    [
     "If it fails",
     "Retried later"
    ]
   ],
   "size": "8 KB",
   "why": "A failure here does not disturb the user. The task can be retried several times with a delay.",
   "real": "250 2.0.0 OK  queued as 4F1A2B",
   "fail": [
    [
     "Email lands in the spam folder",
     "The domain's SPF or DKIM settings are not correct yet."
    ],
    [
     "The email service rejects it",
     "The sending limit was exceeded or the credentials are wrong. Put failed tasks in a separate queue to inspect."
    ]
   ],
   "tryit": "redis-cli LLEN antrean:email:gagal"
  },
  {
   "title": "Done, the task is removed",
   "info": "250 OK",
   "note": "The email service accepted the message. The worker marks the task done and goes back to waiting for the next task.",
   "facts": [
    [
     "Result",
     "Email sent"
    ],
    [
     "Task",
     "Removed from the queue"
    ],
    [
     "Worker",
     "Waiting for a new task"
    ]
   ]
  }
 ],
 "problem": "Some work is slow: sending email, generating a PDF report, processing images. If it is done while the user waits, the page feels stuck or times out. The solution: the app just records the task in a queue and answers right away, and a separate process called a worker does it in the background.",
 "myths": [
  [
   "The user has to wait until the email is sent.",
   "No. The user only needs to know that the request was received. The actual sending follows a few seconds later behind the scenes."
  ]
 ]
},
  "replika": {
 "category": "Database",
 "title": "Database replica",
 "sub": "A copy of the database for reads and availability backup",
 "overview": "All changes are written to the primary database. The primary copies those changes to the replica. Read requests go to the replica, and if the primary dies, the replica can be promoted to be the new primary.",
 "facts": [
  [
   "Write",
   "Always to the primary database"
  ],
  [
   "Read",
   "May go to the replica"
  ],
  [
   "Copying",
   "Usually asynchronous"
  ],
  [
   "Risk",
   "The replica can lag briefly"
  ]
 ],
 "nodes": [
  [
   "App",
   "your code"
  ],
  [
   "Primary database",
   "accepts writes"
  ],
  [
   "Replica",
   "serves reads"
  ]
 ],
 "steps": [
  {
   "title": "Write to the primary database",
   "info": "INSERT INTO pesanan ...",
   "note": "Every change (add, update, delete) is always written to the primary database, never to the replica.",
   "facts": [
    [
     "Command",
     "INSERT, UPDATE, DELETE"
    ],
    [
     "Destination",
     "Primary database only"
    ],
    [
     "Why",
     "One source of truth"
    ]
   ],
   "size": "0.2 KB",
   "why": "If two databases both accept writes, the data can conflict. A single primary keeps the order of changes certain.",
   "real": "INSERT INTO pesanan (produk_id, jumlah) VALUES (12, 2);",
   "fail": [
    [
     "Error: The MySQL server is running with the --read-only option",
     "The app tried to write to the replica. Make sure the write connection points to the primary database."
    ]
   ],
   "tryit": "SELECT @@hostname, @@read_only;"
  },
  {
   "title": "The primary copies the change to the replica",
   "info": "Change log is sent and replayed",
   "note": "The primary sends a record of changes (binlog in MySQL, WAL in PostgreSQL). The replica replays it so its contents become the same.",
   "facts": [
    [
     "Mechanism",
     "binlog (MySQL) or WAL (PostgreSQL)"
    ],
    [
     "Nature",
     "Usually asynchronous"
    ],
    [
     "Delay",
     "Milliseconds to seconds"
    ]
   ],
   "size": "0.3 KB",
   "why": "Asynchronous means the primary does not wait for the replica, so writes stay fast. The price: the replica can lag briefly, called replication lag.",
   "real": "SHOW REPLICA STATUS\\G\n  Replica_IO_Running: Yes\n  Replica_SQL_Running: Yes\n  Seconds_Behind_Source: 0",
   "fail": [
    [
     "Newly saved data does not show yet",
     "Read from a replica that is still lagging. For freshly written data, read from the primary for a few seconds."
    ],
    [
     "The replica stops copying",
     "A replication error, for example a full disk or conflicting data. Check the replication status and its error log."
    ]
   ],
   "tryit": "SHOW REPLICA STATUS\\G"
  },
  {
   "title": "Read from the replica",
   "info": "SELECT nama, harga FROM produk",
   "note": "Read requests (viewing products, opening lists) go to the replica, so the primary database is free to accept writes.",
   "facts": [
    [
     "Command",
     "SELECT"
    ],
    [
     "Destination",
     "Replica"
    ],
    [
     "Result",
     "Primary database load drops"
    ]
   ],
   "size": "0.1 KB",
   "why": "Usually most requests are reads. Moving them to a replica adds capacity without changing data.",
   "real": "SELECT nama, harga FROM produk LIMIT 20;",
   "fail": [
    [
     "A user just ordered, but the \"my orders\" page is still empty",
     "Replication lag. Read from the primary for a few seconds after writing."
    ]
   ],
   "tryit": "SELECT @@hostname;"
  },
  {
   "title": "The replica answers",
   "info": "20 product rows",
   "note": "The replica returns the data. The user does not know that the answer came from a copy.",
   "facts": [
    [
     "Result",
     "20 product rows"
    ],
    [
     "From",
     "Replica"
    ],
    [
     "Primary database",
     "Undisturbed"
    ]
   ]
  },
  {
   "title": "The primary database dies",
   "info": "Connection to the primary failed (timeout)",
   "note": "The primary database suddenly dies. The app can no longer write, and the site starts having problems.",
   "facts": [
    [
     "Symptom",
     "Writes fail, timeouts"
    ],
    [
     "Reads",
     "The replica can still serve"
    ],
    [
     "Action",
     "Promote the replica to primary"
    ]
   ],
   "why": "This is the second use of a replica: it already holds almost all the data, so it can take over the primary's role.",
   "real": "ERROR 2003 (HY000): Can't connect to MySQL server on 'db-utama'",
   "fail": [
    [
     "Two databases both claim to be primary (split brain)",
     "The promotion was done without making sure the old primary is really dead. Use a failover tool that ensures it (for example Patroni or Orchestrator)."
    ]
   ],
   "tryit": "SHOW REPLICA STATUS\\G"
  },
  {
   "title": "The replica is promoted to the new primary",
   "info": "Replica promoted, writes work again",
   "note": "The replica becomes the new primary database (failover), and the app writes to it. The site is alive again, possibly with a few of the last changes not yet copied.",
   "facts": [
    [
     "Method",
     "Manual or automatic"
    ],
    [
     "Risk",
     "The last changes may not have been copied"
    ],
    [
     "Lesson",
     "A replica is not a substitute for backups"
    ]
   ],
   "why": "A replica protects availability, not data safety. If data is deleted by mistake, the deletion is copied too. Regular backups are still mandatory.",
   "real": "Typo: DELETE FROM pesanan;\n-> also deleted on the replica within seconds",
   "fail": [
    [
     "Data lost after failover",
     "The replica was lagging when the primary died. Monitor replication lag and consider semi-synchronous replication for important data."
    ]
   ],
   "tryit": "SHOW REPLICA STATUS\\G"
  }
 ],
 "problem": "One database serves both writes and reads. When users are busy, most requests are reads (viewing products, opening lists), and the database is overwhelmed. A replica is a copy of the database that only serves reads, so the load is shared.",
 "myths": [
  [
   "A replica is the same as a backup.",
   "It is not. If data is deleted by a bad query, the deletion is copied to the replica within seconds. Backups are still needed."
  ]
 ]
},
  "cdn": {
 "category": "Speed",
 "title": "CDN",
 "sub": "Static files served from the location nearest the user",
 "overview": "Static files are requested from the CDN address, which sends the user to the nearest location. If that location has no copy yet, it fetches it from the origin server once, stores it, then serves the following users directly from that copy.",
 "facts": [
  [
   "Good for",
   "Images, CSS, JS, video"
  ],
  [
   "Principle",
   "A copy at the nearest location"
  ],
  [
   "Origin server",
   "Your own server"
  ],
  [
   "Terms",
   "HIT (present) and MISS (not yet)"
  ]
 ],
 "nodes": [
  [
   "User",
   "Surabaya"
  ],
  [
   "CDN",
   "nearest location"
  ],
  [
   "Origin server",
   "your server"
  ]
 ],
 "steps": [
  {
   "title": "The user requests the logo image",
   "info": "GET /logo.png (cdn.toko.com)",
   "note": "The static file is requested from the CDN address, which automatically points to the CDN location nearest the user.",
   "facts": [
    [
     "Address",
     "cdn.toko.com"
    ],
    [
     "Served from",
     "Nearest CDN location"
    ],
    [
     "Content",
     "Images, CSS, JS"
    ]
   ],
   "size": "0.4 KB",
   "why": "Physical distance decides speed: even a signal takes time to travel along a cable. The closer, the faster.",
   "real": "GET /logo.png HTTP/2\nHost: cdn.toko.com",
   "fail": [
    [
     "Images do not appear after moving to the CDN",
     "DNS does not point to the CDN yet, or the HTTPS certificate does not cover cdn.toko.com."
    ]
   ],
   "tryit": "curl -I https://cdn.toko.com/logo.png"
  },
  {
   "title": "The CDN does not have it: fetch from the origin server",
   "info": "MISS: GET /logo.png to the origin server",
   "note": "For the first request, the CDN location has no copy yet (cache miss), so it fetches it from your origin server.",
   "facts": [
    [
     "Status",
     "MISS"
    ],
    [
     "Fetched from",
     "Origin server"
    ],
    [
     "Duration",
     "about 180 ms"
    ]
   ],
   "size": "0.4 KB",
   "why": "The same pattern as Redis, only for files and spread over many locations around the world.",
   "real": "x-cache: MISS\nage: 0",
   "fail": [
    [
     "Every request is always a MISS",
     "Headers such as Cache-Control: no-store, or the presence of a cookie, stop the CDN from storing the file."
    ]
   ],
   "tryit": "curl -sI https://cdn.toko.com/logo.png | grep -i x-cache"
  },
  {
   "title": "The origin server sends the file and the storage rule",
   "info": "200 + Cache-Control: max-age=86400",
   "note": "The origin server sends the file together with a rule on how long it may be stored, for example 24 hours.",
   "facts": [
    [
     "Header",
     "Cache-Control: max-age=86400"
    ],
    [
     "Valid for",
     "24 hours"
    ],
    [
     "Rule set by",
     "Your origin server"
    ]
   ],
   "size": "48 KB",
   "why": "The origin server remains the owner of the rules: it decides what may be stored and for how long.",
   "real": "HTTP/2 200\nCache-Control: public, max-age=86400",
   "fail": [
    [
     "The new logo does not show, the old one still does",
     "The old copy is still stored on the CDN. Rename the file (logo.v2.png) or purge the cache."
    ]
   ],
   "tryit": "curl -sI https://toko.com/logo.png | grep -i cache-control"
  },
  {
   "title": "The CDN sends it to the user and stores a copy",
   "info": "200, x-cache: MISS",
   "note": "The first user receives the image, and the CDN stores a copy at that location.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Copy",
     "Stored on the CDN"
    ],
    [
     "Valid for",
     "24 hours"
    ]
   ],
   "size": "48 KB"
  },
  {
   "title": "Another user in the same city requests the same file",
   "info": "GET /logo.png",
   "note": "A few minutes later, another user in the same city opens the same page.",
   "facts": [
    [
     "Request",
     "GET /logo.png"
    ],
    [
     "CDN location",
     "Same as the first user"
    ],
    [
     "Copy",
     "Already there"
    ]
   ],
   "size": "0.4 KB"
  },
  {
   "title": "Answered straight from the CDN (HIT)",
   "info": "200, x-cache: HIT (about 15 ms)",
   "note": "The CDN already has the copy, so it answers directly. The origin server is not touched at all.",
   "facts": [
    [
     "Status",
     "HIT"
    ],
    [
     "Duration",
     "about 15 ms (vs 180 ms)"
    ],
    [
     "Origin server",
     "Not touched"
    ]
   ],
   "size": "48 KB",
   "why": "Thousands of users are served without loading the origin server. Delivery is faster and your server's bandwidth is saved.",
   "real": "x-cache: HIT\nage: 312",
   "fail": [
    [
     "The origin server is still busy even with a CDN",
     "A low HIT ratio. Check the cache rules and whether the file gets a unique parameter every time."
    ]
   ],
   "tryit": "curl -sI https://cdn.toko.com/logo.png | grep -i -e x-cache -e age"
  }
 ],
 "problem": "Users far from your server see long load times, and the server is burdened sending the same images, CSS and JavaScript over and over. A CDN places copies of static files at many locations near users.",
 "myths": [
  [
   "A CDN is only for very large sites.",
   "Small sites benefit too: pages open faster from far away, and the server is not used up sending images."
  ]
 ]
},
  "https": {
 "category": "Security",
 "title": "HTTPS and certificates",
 "sub": "Why the padlock in the browser matters",
 "overview": "The server gets a certificate from a trusted authority (CA). When the browser connects, the server shows that certificate, both agree on a secret key, then all data is sent encrypted.",
 "facts": [
  [
   "Protocol",
   "TLS (formerly SSL)"
  ],
  [
   "Certificate",
   "The server's digital ID card"
  ],
  [
   "CA",
   "For example Let's Encrypt (free)"
  ],
  [
   "Validity",
   "Usually 90 days, renewed automatically"
  ]
 ],
 "nodes": [
  [
   "Browser",
   "the user"
  ],
  [
   "Certificate authority",
   "Let's Encrypt"
  ],
  [
   "Web server",
   "toko.com"
  ]
 ],
 "steps": [
  {
   "title": "(Beforehand) The server gets a certificate",
   "info": "Prove ownership of toko.com, receive the certificate",
   "note": "Before the site goes online, the server owner proves to the CA that they own the domain, then receives a certificate valid for 90 days.",
   "facts": [
    [
     "CA",
     "Let's Encrypt (free)"
    ],
    [
     "Proof",
     "A secret file on the domain"
    ],
    [
     "Validity",
     "90 days"
    ]
   ],
   "why": "A certificate is a digital ID card. A CA trusted by browsers guarantees that this key really belongs to toko.com.",
   "real": "$ certbot --nginx -d toko.com\nSuccessfully received certificate.\nThis certificate expires on 2027-02-05.",
   "fail": [
    [
     "The browser warns that the certificate has expired",
     "Automatic renewal failed. Check certbot renew and its timer."
    ]
   ],
   "tryit": "certbot certificates"
  },
  {
   "title": "The browser greets the server",
   "info": "ClientHello: TLS versions and list of ciphers",
   "note": "The browser opens a connection and says what it supports: TLS versions and types of encryption.",
   "facts": [
    [
     "Message",
     "ClientHello"
    ],
    [
     "Content",
     "Supported TLS versions and ciphers"
    ],
    [
     "Site name",
     "toko.com (SNI)"
    ]
   ],
   "size": "0.5 KB",
   "real": "ClientHello\n  version: TLS 1.3\n  server_name: toko.com"
  },
  {
   "title": "The server shows its certificate",
   "info": "Certificate: toko.com, issued by Let's Encrypt",
   "note": "The browser checks three things: the name matches, it is signed by a trusted CA, and it has not expired.",
   "facts": [
    [
     "Checked",
     "Name, CA, validity"
    ],
    [
     "If wrong",
     "A security warning in the browser"
    ],
    [
     "Contains",
     "The server's public key"
    ]
   ],
   "size": "3 KB",
   "why": "The browser already carries a list of trusted CAs. A certificate signed by those CAs can be trusted without knowing the server.",
   "real": "subject: CN=toko.com\nissuer:  Let's Encrypt\nnotAfter: Feb  5 2027",
   "fail": [
    [
     "NET::ERR_CERT_COMMON_NAME_INVALID",
     "The name in the certificate does not match the address being opened."
    ],
    [
     "Incomplete certificate chain",
     "The server only sends its own certificate without the intermediates. Install the fullchain.pem file."
    ]
   ],
   "tryit": "openssl s_client -connect toko.com:443 -servername toko.com"
  },
  {
   "title": "Agree on a secret key",
   "info": "Key exchange (ECDHE): same session key on both sides",
   "note": "The browser and server compute the same secret key without ever sending it over the network. This key is valid only for this session.",
   "facts": [
    [
     "Method",
     "ECDHE"
    ],
    [
     "Result",
     "Same session key on both sides"
    ],
    [
     "Eavesdropper",
     "Cannot compute it"
    ]
   ],
   "size": "0.1 KB",
   "why": "Encrypting with one shared key is much faster for large data. The public key is only used to agree on it safely.",
   "real": "Session key: computed separately, never sent",
   "fail": [
    [
     "handshake failure",
     "The browser and server have no TLS version or cipher in common. Update the server configuration (disable old TLS)."
    ]
   ],
   "tryit": "curl -v https://toko.com 2>&1 | grep -i tls"
  },
  {
   "title": "The encrypted connection is ready",
   "info": "Finished: TLS 1.3",
   "note": "The exchange is complete. The padlock appears in the browser, and all data after this is encrypted.",
   "facts": [
    [
     "Status",
     "Encrypted"
    ],
    [
     "Version",
     "TLS 1.3"
    ],
    [
     "Sign in the browser",
     "Padlock"
    ]
   ]
  },
  {
   "title": "The password is sent encrypted",
   "info": "POST /login (encrypted content)",
   "note": "From now on all content, including the password, looks like random data to anyone on the network path. Only the server can open it.",
   "facts": [
    [
     "Content seen by an eavesdropper",
     "Random data"
    ],
    [
     "Who can open it",
     "Only the server"
    ],
    [
     "Without HTTPS",
     "The password is plainly readable"
    ]
   ],
   "size": "0.6 KB",
   "why": "This is why every login page must use HTTPS: without it, anyone on the same Wi-Fi can read your password.",
   "real": "Without HTTPS:  password=rahasia123\nWith HTTPS:     17 03 03 00 5a 8f c1 e2 07 ...",
   "fail": [
    [
     "Images or scripts are blocked (mixed content)",
     "An HTTPS page loads resources over HTTP. Change all links to HTTPS."
    ],
    [
     "Users open http:// and are not safe",
     "There is no automatic redirect yet. Add a 301 redirect from HTTP to HTTPS."
    ]
   ],
   "tryit": "curl -I http://toko.com"
  }
 ],
 "problem": "Without encryption, anyone on the network path (public Wi-Fi, the internet provider) can read or change the data passing through, including passwords. HTTPS encrypts the data and makes sure you are really talking to the genuine server, not a fraudster.",
 "myths": [
  [
   "The padlock in the browser means the site is definitely safe.",
   "No. The padlock only means the connection is encrypted and the site name matches. Fraudulent sites can use HTTPS too."
  ]
 ]
},
  "rate-limit": {
 "category": "Security",
 "title": "Request limiting",
 "sub": "Holding back bots without bothering normal users",
 "overview": "A gate (for example Nginx) counts how many times an address makes requests in one minute. Under the limit, requests are forwarded. Over the limit, the gate answers 429 Too Many Requests immediately and the app is not burdened.",
 "facts": [
  [
   "Example rule",
   "10 requests per minute per address"
  ],
  [
   "Answer when limited",
   "429 Too Many Requests"
  ],
  [
   "Installed at",
   "The gate, in front of the app"
  ],
  [
   "Good for",
   "Login, sign-up, APIs"
  ]
 ],
 "nodes": [
  [
   "Normal user",
   "1 request"
  ],
  [
   "Bot",
   "tries many passwords"
  ],
  [
   "Gate",
   "Nginx, counting"
  ],
  [
   "App",
   "your code"
  ]
 ],
 "steps": [
  {
   "title": "A normal user opens the login page",
   "info": "GET /login (once)",
   "note": "A normal user requests only once or twice. The gate counts it and sees it is far below the limit.",
   "facts": [
    [
     "Limit",
     "10 requests per minute"
    ],
    [
     "This user",
     "1 request"
    ],
    [
     "Result",
     "Passes"
    ]
   ],
   "why": "The limit is chosen to be loose for human behavior and strict for machine behavior. People do not press Sign in 10 times a minute.",
   "real": "limit_req_zone $binary_remote_addr zone=login:10m rate=10r/m;\n\nlocation /login {\n  limit_req zone=login burst=5 nodelay;\n  proxy_pass http://127.0.0.1:3000;\n}",
   "fail": [
    [
     "A real user gets 429",
     "Many people share one IP address (office, campus, internet cafe). Limit per account or per token, not just per IP, or raise the limit."
    ]
   ],
   "tryit": "nginx -T | grep -i limit_req"
  },
  {
   "title": "Forwarded to the app",
   "info": "200 OK",
   "note": "A request under the limit is forwarded as usual. The user does not feel any limiter.",
   "facts": [
    [
     "Status",
     "200 OK"
    ],
    [
     "Added time",
     "Almost zero"
    ],
    [
     "User",
     "Does not notice the limiter"
    ]
   ]
  },
  {
   "title": "A bot hammers the login page",
   "info": "POST /login x 500 in one minute",
   "note": "A bot tries hundreds of email and password combinations in a minute (brute force), from the same address.",
   "facts": [
    [
     "Pattern",
     "500 requests per minute"
    ],
    [
     "Source",
     "One IP address"
    ],
    [
     "Goal",
     "Guess passwords"
    ]
   ],
   "size": "250 KB",
   "why": "Password guessing only works if it can be done very fast and in very large numbers. Limiting the rate makes this attack impractical.",
   "real": "203.0.113.50 - POST /login 200\n203.0.113.50 - POST /login 200\n... (500 lines in 60 seconds)",
   "fail": [
    [
     "The attack is visible in the log but nothing stops it",
     "Rate limiting is not installed on that path. Make sure the limit_req rule applies to /login, not just other pages."
    ]
   ],
   "tryit": "grep \"POST /login\" /var/log/nginx/access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head"
  },
  {
   "title": "Requests 1 to 10 still pass",
   "info": "The first 10 requests are forwarded",
   "note": "While under the limit, the bot is served too. That is why the limit must be small enough that very few guesses get through.",
   "facts": [
    [
     "Passed",
     "The first 10 requests"
    ],
    [
     "The rest",
     "Will be rejected"
    ],
    [
     "App load",
     "Only 10, not 500"
    ]
   ]
  },
  {
   "title": "Request 11 is rejected",
   "info": "429 Too Many Requests, Retry-After: 60",
   "note": "From request 11 on, the gate rejects immediately without forwarding. The app does not know there is an attack.",
   "facts": [
    [
     "Status",
     "429 Too Many Requests"
    ],
    [
     "Header",
     "Retry-After: 60"
    ],
    [
     "App",
     "Not called"
    ]
   ],
   "size": "0.2 KB",
   "why": "Rejecting at the gate is far cheaper than letting the app and database process requests that will certainly be rejected.",
   "real": "HTTP/2 429\nRetry-After: 60\n\nlimiting requests, excess: 5.200 by zone \"login\"",
   "fail": [
    [
     "Rate limiting does not work behind a load balancer",
     "The address read is the load balancer's, not the user's. Use X-Forwarded-For with a correct real_ip configuration."
    ]
   ],
   "tryit": "curl -s -o /dev/null -w \"%{http_code}\\n\" https://toko.com/login"
  },
  {
   "title": "The bot is held back, the app is safe",
   "info": "All following requests from the bot are rejected",
   "note": "For the next minute all of the bot's requests are rejected at the gate. Real users at other addresses are still served normally.",
   "facts": [
    [
     "Bot",
     "Temporarily held back"
    ],
    [
     "Other users",
     "Unaffected"
    ],
    [
     "App load",
     "Normal"
    ]
   ],
   "why": "The goal is not to stop every attack, but to make it so slow that it is no longer profitable.",
   "fail": [
    [
     "The bot hops between IP addresses",
     "Also limit per account being tried, add a CAPTCHA, or temporarily lock the account after several failures."
    ]
   ],
   "tryit": "tail -n 50 /var/log/nginx/error.log | grep limiting"
  }
 ],
 "problem": "The login page is a favorite target: bots try thousands of password combinations within minutes. Without a limit, the app is busy serving bots and real users slow down too. Rate limiting rejects requests that come too often, before they reach the app.",
 "myths": [
  [
   "Rate limiting is enough to stop a big attack (DDoS).",
   "No. A big attack floods the network before it reaches your gate. That needs protection in front, such as a CDN or an anti-DDoS provider. Rate limiting holds back small to medium abuse."
  ]
 ]
},
  "monitoring": {
 "category": "Operations",
 "title": "Monitoring and alerts",
 "sub": "Know about a problem before users complain",
 "overview": "The server regularly reports metrics (CPU, memory, disk) to storage. Alert rules check the numbers against thresholds. If a threshold is exceeded long enough, a notification is sent to you through Telegram, WhatsApp or email.",
 "facts": [
  [
   "Metrics",
   "CPU, memory, disk, network"
  ],
  [
   "Interval",
   "About 15 seconds"
  ],
  [
   "Alert",
   "Threshold and duration"
  ],
  [
   "Notifications",
   "Telegram, WhatsApp, email"
  ]
 ],
 "nodes": [
  [
   "Server",
   "srv-01"
  ],
  [
   "Metric storage",
   "time-series data"
  ],
  [
   "Alert rule",
   "disk above 90%?"
  ],
  [
   "Notification channel",
   "Telegram, WhatsApp, email"
  ],
  [
   "You",
   "on your phone"
  ]
 ],
 "steps": [
  {
   "title": "The server reports its condition every 15 seconds",
   "info": "cpu=42% mem=61% disk=78%",
   "note": "An agent on the server measures CPU, memory, disk and network, then sends them to the metric storage continuously.",
   "facts": [
    [
     "Interval",
     "15 seconds"
    ],
    [
     "Content",
     "CPU, memory, disk, network"
    ],
    [
     "Stored",
     "Along with its history"
    ]
   ],
   "size": "2 KB",
   "why": "History lets you compare: what is it usually, and when did it start rising? A single momentary number is almost useless.",
   "real": "node_filesystem_avail_bytes{mountpoint=\"/var\"} 2.1e+10\nnode_memory_MemAvailable_bytes 6.4e+09",
   "fail": [
    [
     "The graph is empty or stalled",
     "The agent is dead, or a firewall blocks the path to the metric storage. Check that the agent is running and its port is open."
    ]
   ],
   "tryit": "curl -s localhost:9100/metrics | head"
  },
  {
   "title": "The disk starts filling: 93%",
   "info": "disk /var = 93%",
   "note": "Logs have piled up for days. The /var disk usage rises slowly up to 93%, and nobody has noticed yet.",
   "facts": [
    [
     "Disk /var",
     "93%"
    ],
    [
     "Rate of increase",
     "About 2% per day"
    ],
    [
     "Time left",
     "A few days"
    ]
   ],
   "size": "2 KB",
   "why": "Problems like this are slow and silent. Without monitoring, they are only discovered after the disk reaches 100% and the app dies.",
   "real": "Filesystem  Size  Used Avail Use%\n/dev/sda2    50G   46G  3.6G  93% /var",
   "fail": [
    [
     "The disk is full but nothing changed",
     "Deleted files are still held by a process (lsof +L1), or inodes ran out (df -i)."
    ]
   ],
   "tryit": "df -h /var"
  },
  {
   "title": "The rule checks the numbers",
   "info": "disk /var > 90% for 5 minutes?",
   "note": "The alert rule compares the data to the threshold. The \"for 5 minutes\" condition prevents false alarms from a momentary spike.",
   "facts": [
    [
     "Threshold",
     "90%"
    ],
    [
     "Duration",
     "5 minutes in a row"
    ],
    [
     "Purpose of the duration",
     "Prevents false alarms"
    ]
   ],
   "why": "A threshold without a duration makes the alarm ring for harmless short spikes, until in the end all alarms are ignored (alert fatigue).",
   "real": "alert: DiskHampirPenuh\nexpr: disk_used_percent{mount=\"/var\"} > 90\nfor: 5m",
   "fail": [
    [
     "Too many notifications",
     "The threshold is too low or there is no duration. Only create alerts that need action."
    ],
    [
     "Alerts arrive late",
     "The duration is too long or data is collected too rarely."
    ]
   ],
   "tryit": "df -h /var"
  },
  {
   "title": "Condition met: the alert fires",
   "info": "FIRING: disk /var 93% > 90% (5 minutes)",
   "note": "The condition held for five minutes, so the rule changes to FIRING and is ready to send a notification.",
   "facts": [
    [
     "Status",
     "FIRING"
    ],
    [
     "Since",
     "5 minutes ago"
    ],
    [
     "Level",
     "Warning"
    ]
   ]
  },
  {
   "title": "The notification is sent",
   "info": "[WARNING] disk /var 93% on srv-01",
   "note": "The rule sends a message to the channel you chose. It usually says which server, what the problem is, and how severe it is.",
   "facts": [
    [
     "Content",
     "Server, problem, level"
    ],
    [
     "Channel",
     "Telegram, WhatsApp, email"
    ],
    [
     "Duration",
     "A few seconds"
    ]
   ],
   "size": "0.2 KB",
   "why": "The message must answer immediately: which server, what is wrong, and how serious. Without that, the recipient has to find out first.",
   "real": "[WARNING] disk /var 93% on srv-01\nSince 14:02. Rising ~2% per day.",
   "fail": [
    [
     "No notification although the server is down",
     "The monitoring runs on the same server that died. Set up an external monitor that checks periodically."
    ]
   ],
   "tryit": "curl -s -o /dev/null -w \"%{http_code}\\n\" https://toko.com"
  },
  {
   "title": "You receive the message and act",
   "info": "The notification arrives on your phone",
   "note": "You are told while the disk still has a few days left. Time to clean the logs or add disk, before any user is affected.",
   "facts": [
    [
     "Time left",
     "A few days"
    ],
    [
     "Action",
     "Clean logs or add disk"
    ],
    [
     "Users",
     "Not affected yet"
    ]
   ],
   "why": "This is the end goal: the problem is handled while it is still cheap, not once it has become an incident.",
   "real": "$ du -sh /var/log/* | sort -rh | head -3\n31G  /var/log/app\n 2G  /var/log/nginx",
   "fail": [
    [
     "Messages are ignored because they come too often",
     "Alert fatigue. Remove alerts that need no action and set their severity levels."
    ]
   ],
   "tryit": "du -sh /var/log/* | sort -rh | head -5"
  }
 ],
 "problem": "A server only feels broken once users complain, although the signs were visible hours earlier: the disk getting fuller, memory steadily rising. Monitoring records the server's condition continuously and tells you when something crosses a threshold, long before it breaks.",
 "myths": [
  [
   "Monitoring means staring at graphs all the time.",
   "No. The point is exactly that you do not have to stare at anything, and are only told when something needs action."
  ]
 ]
},
  "backup": {
 "category": "Database",
 "title": "Backup and restore",
 "sub": "A backup only counts if it can be restored",
 "overview": "The database is backed up on a schedule into a single file, copied to storage separate from the server, and occasionally test-restored to make sure it is usable. In a disaster, the latest backup is restored to a replacement database.",
 "facts": [
  [
   "3-2-1 rule",
   "3 copies, 2 media types, 1 off-site"
  ],
  [
   "RPO",
   "Data you may lose (since the last backup)"
  ],
  [
   "RTO",
   "How long recovery takes"
  ],
  [
   "Test",
   "Practice restores regularly"
  ]
 ],
 "nodes": [
  [
   "Database",
   "production data"
  ],
  [
   "Backup file",
   "toko-2026-11-08.sql.gz"
  ],
  [
   "Separate storage",
   "outside the server"
  ],
  [
   "Replacement database",
   "new server"
  ],
  [
   "App",
   "your code"
  ]
 ],
 "steps": [
  {
   "title": "Create a scheduled backup",
   "info": "mysqldump ... | gzip > toko-2026-11-08.sql.gz",
   "note": "Every night, the database is dumped into a single file containing all its data and structure.",
   "facts": [
    [
     "Schedule",
     "Every night at 02:00"
    ],
    [
     "Result",
     "One compressed file"
    ],
    [
     "Content",
     "Structure and all data"
    ]
   ],
   "size": "148 MB",
   "why": "A single file is easy to store, copy and restore. The --single-transaction option keeps the data consistent without locking the database.",
   "real": "$ mysqldump --single-transaction --routines toko | gzip > toko-2026-11-08.sql.gz\n$ ls -lh toko-2026-11-08.sql.gz\n-rw-r--r-- 1 backup backup 148M  toko-2026-11-08.sql.gz",
   "fail": [
    [
     "The backup file is 0 or very small",
     "The dump failed without anyone knowing (wrong credentials, full disk). Check the size and exit code every time."
    ],
    [
     "The server slows down during backup",
     "The dump loads the database. Schedule it at a quiet hour or run it on a replica."
    ]
   ],
   "tryit": "ls -lh /backup/ | tail -5"
  },
  {
   "title": "Copy to a separate place",
   "info": "rclone copy toko-2026-11-08.sql.gz remote:backup/",
   "note": "The file is copied right away to storage separate from the server. A backup that exists only on the same server is lost together with it when that server breaks.",
   "facts": [
    [
     "Destination",
     "Storage outside the server"
    ],
    [
     "Reason",
     "One disaster must not take both"
    ],
    [
     "Extras",
     "Encryption and retention"
    ]
   ],
   "size": "148 MB",
   "why": "A server that breaks, burns or gets ransomware takes everything on it along, including a backup on the same disk.",
   "real": "$ rclone copy /backup/toko-2026-11-08.sql.gz remote:backup/toko/\nTransferred: 148 MiB / 148 MiB, 100%",
   "fail": [
    [
     "The backup is encrypted by ransomware too",
     "The storage can be deleted from the same server. Use immutable storage or an account that can only append."
    ],
    [
     "The copy never arrives",
     "The storage credentials expired. Monitor whether the copy succeeds, not just the file creation."
    ]
   ],
   "tryit": "rclone ls remote:backup/toko/ | tail -3"
  },
  {
   "title": "The database breaks: download the latest backup",
   "info": "Download the 08 Nov backup, restore to a new server",
   "note": "The database disk fails (marked DEAD). The latest backup is downloaded from the separate storage to a replacement server and restored.",
   "facts": [
    [
     "Source",
     "Separate storage"
    ],
    [
     "Destination",
     "New database server"
    ],
    [
     "Command",
     "gunzip then mysql"
    ]
   ],
   "size": "148 MB",
   "why": "Because the backup is in a separate place, the failure of the main server does not take the data with it.",
   "real": "$ rclone copy remote:backup/toko/toko-2026-11-08.sql.gz /restore/\n$ gunzip < /restore/toko-2026-11-08.sql.gz | mysql toko",
   "fail": [
    [
     "The restore fails midway",
     "The file is corrupt or the database version differs. This is why restores must be practiced, not tried for the first time in a disaster."
    ],
    [
     "The restore takes very long",
     "The data is large and the indexes are rebuilt. Measure the time during practice so you know a realistic recovery target (RTO)."
    ]
   ],
   "tryit": "mysql -e \"SELECT COUNT(*) FROM toko.pesanan;\""
  },
  {
   "title": "The app is pointed to the replacement database",
   "info": "DB_HOST changed to the new server",
   "note": "The app is connected to the newly restored database. The change is just one configuration line, then the app is restarted.",
   "facts": [
    [
     "Change",
     "DB_HOST to the new server"
    ],
    [
     "Next step",
     "Restart the app"
    ],
    [
     "Users",
     "Start being served again"
    ]
   ],
   "why": "Keeping the database address in a single configuration place makes this switch fast and low in mistakes.",
   "real": "DB_HOST=10.0.0.40   # previously 10.0.0.30\nsystemctl restart toko",
   "fail": [
    [
     "The app is still connected to the old database",
     "Other configuration or a connection cache still uses the old address. Check every place that stores the database address."
    ]
   ],
   "tryit": "grep DB_HOST /etc/toko/.env"
  },
  {
   "title": "Check the data: recovered up to the last backup",
   "info": "Data up to 02:00, anything after is lost",
   "note": "The app is alive again with data up to the time of the last backup. Transactions after 02:00 are not in the backup, so they are lost. This is called RPO.",
   "facts": [
    [
     "Data recovered up to",
     "The last backup (02:00)"
    ],
    [
     "Data lost",
     "After the last backup"
    ],
    [
     "Term",
     "RPO (data-loss limit)"
    ]
   ],
   "why": "How often you back up decides how much data you are willing to lose. For data that must not be lost, add archiving of the change log (binlog).",
   "real": "Last backup    : 02:00\nDisaster occurred: 13:40\nData lost       : 11 hours 40 minutes",
   "fail": [
    [
     "Too much data is lost",
     "Backups are too infrequent. Shorten the schedule or archive the binlog for point-in-time recovery."
    ]
   ],
   "tryit": "mysql -e \"SELECT MAX(dibuat) FROM toko.pesanan;\""
  }
 ],
 "problem": "Disks can fail, data can be deleted by a typo, or a server can be hit by ransomware. Without a copy in a separate place, the data is gone forever. But a backup that has never been test-restored often turns out to be empty or corrupt, and is only discovered when it is needed.",
 "myths": [
  [
   "A backup succeeded if the file exists.",
   "No. A backup succeeds only if it can be restored. A file that exists but is empty or corrupt happens often, and the only way to know is to try a restore."
  ]
 ]
},
  "deploy": {
 "category": "Operations",
 "title": "Deploy without downtime",
 "sub": "Two versions side by side, switch, and able to go back",
 "overview": "The old version (blue) keeps serving users. The new version (green) is started next to it and tested. Once healthy, traffic is switched to green. If it turns out to have problems, traffic is returned to blue, which is still alive.",
 "facts": [
  [
   "Pattern name",
   "Blue-green deployment"
  ],
  [
   "Old version",
   "Blue, stays alive"
  ],
  [
   "New version",
   "Green, tested first"
  ],
  [
   "Rollback",
   "Just point the traffic back"
  ]
 ],
 "nodes": [
  [
   "User",
   "many people"
  ],
  [
   "Load balancer",
   "traffic director"
  ],
  [
   "Version 1 (blue)",
   "currently serving"
  ],
  [
   "Version 2 (green)",
   "new version"
  ]
 ],
 "steps": [
  {
   "title": "Users arrive as usual",
   "info": "GET /",
   "note": "While the update is in progress, users keep arriving through the same address.",
   "facts": [
    [
     "Address",
     "Stays the same"
    ],
    [
     "Users",
     "Do not know there is an update"
    ],
    [
     "Traffic director",
     "Load balancer"
    ]
   ]
  },
  {
   "title": "All users are served by version 1",
   "info": "All traffic to Version 1 (blue)",
   "note": "Right now only version 1 is alive and serving users.",
   "facts": [
    [
     "Traffic",
     "100% to Version 1"
    ],
    [
     "Version 2",
     "Not there yet"
    ],
    [
     "Status",
     "Normal"
    ]
   ],
   "why": "A stable starting state: if the update fails, we know exactly where to go back to.",
   "real": "upstream toko {\n  server 10.0.0.11:3000;   # blue (version 1)\n}"
  },
  {
   "title": "Version 2 is installed and tested",
   "info": "Version 2 running, health check passes (no users)",
   "note": "The new version is started next to the old one and its health is checked. No users have been directed there yet.",
   "facts": [
    [
     "Version 2",
     "Started side by side"
    ],
    [
     "Checks",
     "Health check and a quick test"
    ],
    [
     "Users",
     "Not directed yet"
    ]
   ],
   "why": "The new version is tried first in the real environment without risking users. Mistakes show up before anyone is affected.",
   "real": "$ curl -s http://10.0.0.12:3000/health\n{\"status\":\"ok\",\"versi\":\"2.0.0\"}",
   "fail": [
    [
     "The new version fails in production although it passed testing",
     "Configuration or data differs. Make the environments the same, and also test with realistic data."
    ]
   ],
   "tryit": "curl -s http://10.0.0.12:3000/health"
  },
  {
   "title": "Switch traffic to version 2",
   "info": "Change upstream, nginx -s reload",
   "note": "Once healthy, the traffic direction is changed to version 2. The switch is a single configuration change, and a reload does not cut connections that are in progress.",
   "facts": [
    [
     "Change",
     "One line in the configuration"
    ],
    [
     "Command",
     "nginx -s reload"
    ],
    [
     "Active connections",
     "Not cut"
    ]
   ],
   "why": "A reload creates new processes with the new configuration, while the old processes finish the requests already in progress. Users feel no pause.",
   "real": "upstream toko {\n  # server 10.0.0.11:3000;   # blue\n  server 10.0.0.12:3000;      # green (version 2)\n}\n\n$ nginx -t && nginx -s reload",
   "fail": [
    [
     "Users are logged out after the switch",
     "Login sessions were stored in the old version's memory. Keep sessions in a shared place such as Redis."
    ],
    [
     "Errors after the switch because of the database schema",
     "The new version needs a database change that does not match the old version. Change the database in stages so both versions can use it."
    ]
   ],
   "tryit": "nginx -t"
  },
  {
   "title": "A bug is found: errors rise",
   "info": "Version 2's error percentage jumps",
   "note": "A few minutes later monitoring shows errors in version 2 rising sharply. Version 2 is marked as having problems.",
   "facts": [
    [
     "Symptom",
     "500 errors jump"
    ],
    [
     "Source",
     "Version 2"
    ],
    [
     "Action",
     "Rollback"
    ]
   ],
   "why": "Because version 1 is still alive, the \"go back\" option is available instantly. That is what makes deploys bolder and safer.",
   "real": "14:21  versi=2.0.0  error_rate=0.4%\n14:24  versi=2.0.0  error_rate=18.7%",
   "fail": [
    [
     "Nobody knows the new version has problems",
     "There is no error-rate monitoring per version. Watch the error rate after every deploy."
    ]
   ],
   "tryit": "journalctl -u toko --since \"10 min ago\" | grep -ci error",
   "downLabel": "PROBLEM"
  },
  {
   "title": "Rollback in seconds",
   "info": "Point traffic back to Version 1",
   "note": "Traffic is returned to version 1, which is still alive and healthy. Users are back to normal within seconds, and version 2 can be fixed calmly.",
   "facts": [
    [
     "Rollback time",
     "Seconds"
    ],
    [
     "Active version",
     "Version 1 (blue)"
    ],
    [
     "Version 2",
     "Fixed without rushing"
    ]
   ],
   "why": "A fast rollback means small impact on users. This pattern turns a deploy from a tense moment into a routine thing.",
   "real": "upstream toko {\n  server 10.0.0.11:3000;   # blue (version 1)\n}\n\n$ nginx -t && nginx -s reload",
   "fail": [
    [
     "The rollback fails because the data has changed",
     "Version 2 already changed a data structure that version 1 does not recognize. Design data changes to be backward-compatible."
    ]
   ],
   "tryit": "nginx -t"
  }
 ],
 "problem": "Updating an app by shutting down the old version and starting the new one makes the site go down for seconds to minutes, and if the new version has problems, users are hit directly. With two versions running side by side, users are moved over once the new version has proven healthy, and can be returned within seconds.",
 "myths": [
  [
   "Every deploy must make the site go down briefly.",
   "Not necessarily. With two versions side by side and a switch at the load balancer, users do not feel the move."
  ]
 ]
},
};
