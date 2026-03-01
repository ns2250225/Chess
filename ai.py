from openai import OpenAI

client = OpenAI(
    api_key="sk-ye66pmHvetYOCYCIBc9eD07683734e959aBd51AaBc87F9Ca",
    base_url="https://api.laozhang.ai/v1"
)

messages = [
    {"role": "system", "content": "你是一个专业的 Python 编程助手"},
    {"role": "user", "content": "如何读取 CSV 文件？"},
    {"role": "assistant", "content": "可以使用 pandas 库的 read_csv() 函数..."},
    {"role": "user", "content": "那如何过滤特定列的数据？"}
]

response = client.chat.completions.create(
    model="gemini-2.5-flash-preview-04-17",
    messages=messages
)

print(response.choices[0].message.content)