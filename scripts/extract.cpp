// Потоковая вырезка из XML planet-091230. Код рассчитан на конкретный формат planet.c:
// один тег в строке, точки, затем линии и отношения в порядке возрастания id.
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <string>
#include <unordered_set>
#include <vector>

using namespace std;
static double attr(string_view row, const char* key) {
    auto p = row.find(key);
    return p == string::npos ? -999 : strtod(row.data() + p + strlen(key), nullptr);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string block;
    char *buf = nullptr;
    size_t capacity = 0;
    ssize_t bytes;
    unordered_set<long> nodes, ways;
    nodes.reserve(1000000);
    vector<bool> seen(640000000); // 80 МБ на проверку ссылок без аллокаций
    bool keep = false, started = false, done = false;
    long id = 0, count = 0;
    cout << "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<osm version=\"0.6\" generator=\"moscow09\">\n";
    while((bytes = ::getline(&buf, &capacity, stdin)) != -1) {
        string_view s(buf,bytes-1);
        if(++count % 50000000 == 0) {
            cerr << count/1000000 << " млн строк, " << nodes.size()
                 << " точек, " << ways.size() << " линий\n";
        }
        if(s.size() < 5) continue;
        if(s.compare(0,8,"  <node ") == 0) {
            started = true;
            keep = false;
            if((s.find(" lat=\"55.") != string::npos || s.find(" lat=\"56.0") != string::npos)
                && (s.find(" lon=\"37.") != string::npos || s.find(" lon=\"38.0") != string::npos)) {
                double y = attr(s," lat=\""), x = attr(s," lon=\"");
                if(y > 55.45 && y < 56.07 && x > 37.05 && x < 38.05) {
                    id = (long)attr(s," id=\"");
                    nodes.insert(id);
                    if(id > 0 && id < (long)seen.size()) seen[id] = true;
                    keep = true;
                    cout << s << '\n';
                }
            }
        } else if(s.compare(0,7,"  <way ") == 0 || s.compare(0,12,"  <relation ") == 0) {
            block = s; block += '\n';
            keep = false;
            id = (long)attr(s," id=\"");
            if(s[s.size()-2] == '/') block.clear();
        } else if(!block.empty()) {
            block += s; block += '\n';
            if(!keep && s.compare(0,8,"    <nd ") == 0) {
                long n = (long)attr(s," ref=\"");
                keep = n > 0 && (n < (long)seen.size() ? seen[n] : nodes.count(n));
            } else if(!keep && s.compare(0,12,"    <member ") == 0) {
                long ref = (long)attr(s," ref=\"");
                keep = s.find("type=\"way\"") != string::npos ? ways.count(ref) :
                        s.find("type=\"node\"") != string::npos && nodes.count(ref);
            } else if(s[2]=='<' && s[3]=='/') {
                if(keep) {
                    cout << block;
                    if(s[4]=='w') ways.insert(id);
                }
                block.clear(); keep = false;
            }
        } else if(s.compare(0,6,"</osm>") == 0) {
            done = true;
        } else if(keep) {
            cout << s << '\n';
        }
    }
    free(buf);
    cout << "</osm>\n";
    cerr << "Всего " << nodes.size() << " точек, " << ways.size() << " линий.\n";
    return (started && done && nodes.size()>50000 && ways.size()>2000 && cout.good()) ? 0 : 1;
}
