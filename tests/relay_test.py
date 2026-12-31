import sys, pathlib, tempfile, unittest, threading, json, http.client, ssl
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from relay import Planner, SecureServer, Remote

class SyncTest(unittest.TestCase):
    def test_revision_and_auth(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Planner(temp)
            data=dict(version=1,tasks=[],goals=[],habits=[],sessions=[])
            auth="Bearer "+p.token
            self.assertEqual(p.exchange({}, "")[0],401)
            self.assertEqual(p.exchange({"data":data,"revision":0},auth)[0],200)
            self.assertEqual(p.exchange({"data":data,"revision":0},auth)[0],409)
            self.assertEqual(Planner(temp).exchange({},auth)[1]["data"],data)
            p.revoke()
            self.assertEqual(p.exchange({},auth)[0],401)
            self.assertEqual(p.exchange({"known":1})[1],dict(channel=p.channel,revision=1))

    def test_tls(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Planner(temp)
            server=SecureServer(('127.0.0.1',0),Remote)
            server.planner=p
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                context=ssl.create_default_context(cafile=str(p.folder/'cert.pem'))
                context.check_hostname=False
                for path,token,status in [('/api/sync','wrong',401),('/api/sync',p.token,200),('/api/pair',p.token,404)]:
                    conn=http.client.HTTPSConnection('127.0.0.1',server.server_port,context=context)
                    conn.request('POST',path,'{}',{'Authorization':'Bearer '+token})
                    self.assertEqual(conn.getresponse().status,status)
                    conn.close()
            finally:
                server.shutdown()
                server.server_close()
if __name__=='__main__':
    unittest.main()
